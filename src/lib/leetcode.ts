import { prisma } from "./prisma";
import { ensureCatalogSeeded } from "./catalog";
import { getWeekRange } from "./dates";
import { getOrCreateSettings } from "./deck";

const LEETCODE_GRAPHQL_URL = "https://leetcode.com/graphql";

interface LeetCodeProfileResponse {
  data?: {
    matchedUser: {
      username: string;
      profile: {
        realName: string | null;
        userAvatar: string | null;
        ranking: number | null;
      };
      submitStatsGlobal: {
        acSubmissionNum: Array<{
          difficulty: string;
          count: number;
        }>;
      };
    } | null;
    recentAcSubmissionList?: Array<{
      id: string;
      title: string;
      titleSlug: string;
      timestamp: string;
    }>;
  };
  errors?: Array<{ message: string }>;
}

export interface SyncResult {
  ok: boolean;
  username: string;
  fetchedCount: number;
  matchedCount: number;
  newlySolvedCount: number;
  newlySolved: Array<{
    leetcodeId: number;
    title: string;
    difficulty: string;
    patternName: string;
    wasActiveCard: boolean;
  }>;
  profile: {
    totalSolved: number;
    easySolved: number;
    mediumSolved: number;
    hardSolved: number;
    ranking: number | null;
    avatarUrl: string | null;
    realName: string | null;
  } | null;
  syncedAt: string;
  error?: string;
}

const SYNC_QUERY = `
  query getUserSyncData($username: String!, $limit: Int!) {
    matchedUser(username: $username) {
      username
      profile {
        realName
        userAvatar
        ranking
      }
      submitStatsGlobal {
        acSubmissionNum {
          difficulty
          count
        }
      }
    }
    recentAcSubmissionList(username: $username, limit: $limit) {
      id
      title
      titleSlug
      timestamp
    }
  }
`;

export function normalizeUsername(raw: string): string {
  const trimmed = raw.trim();
  const urlMatch = trimmed.match(/leetcode\.com\/(?:u\/)?([^/?#]+)/i);
  const candidate = (urlMatch && urlMatch[1] ? urlMatch[1].trim() : trimmed.replace(/^@/, ""));
  // Strict handle check to avoid sending junk characters upstream
  if (!/^[a-zA-Z0-9_-]{1,50}$/.test(candidate)) {
    return "";
  }
  return candidate;
}

export async function syncLeetCodeProfile(
  userId: string,
  rawUsername?: string
): Promise<SyncResult> {
  await ensureCatalogSeeded();
  const settings = await getOrCreateSettings(userId);
  const username = normalizeUsername(rawUsername ?? settings.leetcodeUsername ?? "");
  const now = new Date();

  if (!username) {
    return {
      ok: false,
      username: "",
      fetchedCount: 0,
      matchedCount: 0,
      newlySolvedCount: 0,
      newlySolved: [],
      profile: null,
      syncedAt: now.toISOString(),
      error: "No LeetCode username configured. Add your username in Settings.",
    };
  }

  let payload: LeetCodeProfileResponse;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);

    const res = await fetch(LEETCODE_GRAPHQL_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "Mozilla/5.0 (compatible; BlindDeck/1.0)",
        Referer: "https://leetcode.com",
      },
      body: JSON.stringify({
        query: SYNC_QUERY,
        variables: { username, limit: 50 },
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    clearTimeout(timer);

    if (!res.ok) {
      throw new Error(`LeetCode returned HTTP ${res.status}. Please try again shortly.`);
    }

    payload = (await res.json()) as LeetCodeProfileResponse;
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.name === "AbortError"
          ? "Request to LeetCode timed out. Check your internet connection."
          : err.message
        : "Failed to reach LeetCode.";

    await prisma.syncLog.create({
      data: {
        userId,
        username,
        fetchedCount: 0,
        matchedCount: 0,
        newlySolvedCount: 0,
        errorMessage: msg,
      },
    });

    return {
      ok: false,
      username,
      fetchedCount: 0,
      matchedCount: 0,
      newlySolvedCount: 0,
      newlySolved: [],
      profile: null,
      syncedAt: now.toISOString(),
      error: msg,
    };
  }

  const matchedUser = payload.data?.matchedUser;
  if (!matchedUser) {
    const msg = `LeetCode user "${username}" was not found or profile is private.`;
    await prisma.syncLog.create({
      data: {
        userId,
        username,
        fetchedCount: 0,
        matchedCount: 0,
        newlySolvedCount: 0,
        errorMessage: msg,
      },
    });
    return {
      ok: false,
      username,
      fetchedCount: 0,
      matchedCount: 0,
      newlySolvedCount: 0,
      newlySolved: [],
      profile: null,
      syncedAt: now.toISOString(),
      error: msg,
    };
  }

  const acNums = matchedUser.submitStatsGlobal?.acSubmissionNum ?? [];
  const getCount = (diff: string) =>
    acNums.find((item) => item.difficulty === diff)?.count ?? 0;

  const profileStats = {
    totalSolved: getCount("All"),
    easySolved: getCount("Easy"),
    mediumSolved: getCount("Medium"),
    hardSolved: getCount("Hard"),
    ranking: matchedUser.profile?.ranking ?? null,
    avatarUrl: matchedUser.profile?.userAvatar ?? null,
    realName: matchedUser.profile?.realName ?? null,
  };

  await prisma.userSettings.update({
    where: { userId },
    data: {
      leetcodeUsername: matchedUser.username,
      lastSyncedAt: now,
      lcTotalSolved: profileStats.totalSolved,
      lcEasySolved: profileStats.easySolved,
      lcMediumSolved: profileStats.mediumSolved,
      lcHardSolved: profileStats.hardSolved,
      lcRanking: profileStats.ranking,
      lcAvatarUrl: profileStats.avatarUrl,
      lcRealName: profileStats.realName,
    },
  });

  const submissions = payload.data?.recentAcSubmissionList ?? [];
  const slugs = Array.from(new Set(submissions.map((s) => s.titleSlug)));

  const latestTimestampBySlug = new Map<string, number>();
  for (const sub of submissions) {
    const ts = Number(sub.timestamp);
    if (!Number.isFinite(ts)) continue;
    const prev = latestTimestampBySlug.get(sub.titleSlug);
    if (prev === undefined || ts > prev) {
      latestTimestampBySlug.set(sub.titleSlug, ts);
    }
  }

  const matchedProblems =
    slugs.length > 0
      ? await prisma.problem.findMany({
          where: { titleSlug: { in: slugs } },
          include: { pattern: true },
        })
      : [];

  const existingProgress =
    matchedProblems.length > 0
      ? await prisma.userProblemProgress.findMany({
          where: {
            userId,
            problemId: { in: matchedProblems.map((p) => p.id) },
          },
        })
      : [];
  const progByProblemId = new Map(existingProgress.map((p) => [p.problemId, p]));

  const weekRange = getWeekRange();
  const currentCycle = await prisma.weeklyCycle.findUnique({
    where: {
      userId_weekStart: {
        userId,
        weekStart: weekRange.weekStart,
      },
    },
    include: { slots: { orderBy: { slotIndex: "asc" } } },
  });

  const newlySolved: SyncResult["newlySolved"] = [];

  for (const problem of matchedProblems) {
    const currentStatus = progByProblemId.get(problem.id)?.status ?? "unsolved";
    if (currentStatus === "solved" || currentStatus === "prior_solved") {
      continue;
    }

    const ts = latestTimestampBySlug.get(problem.titleSlug);
    const solvedAt = ts ? new Date(ts * 1000) : now;

    await prisma.userProblemProgress.upsert({
      where: { userId_problemId: { userId, problemId: problem.id } },
      update: {
        status: "solved",
        solvedAt,
        solvedVia: "leetcode_sync",
      },
      create: {
        userId,
        problemId: problem.id,
        status: "solved",
        solvedAt,
        solvedVia: "leetcode_sync",
      },
    });

    let wasActiveCard = false;

    if (currentCycle) {
      const activeSlot = currentCycle.slots.find(
        (s) => s.status === "active" && s.problemId === problem.id
      );

      if (activeSlot) {
        wasActiveCard = true;
        await prisma.weeklyDeckSlot.update({
          where: { id: activeSlot.id },
          data: { status: "completed", completedAt: solvedAt },
        });
        activeSlot.status = "completed";
      } else if (solvedAt >= weekRange.startDate && solvedAt <= weekRange.endDate) {
        const matchingPending = currentCycle.slots.find(
          (s) => s.status === "pending" && s.patternId === problem.patternId
        );
        if (matchingPending) {
          await prisma.weeklyDeckSlot.update({
            where: { id: matchingPending.id },
            data: {
              status: "completed",
              problemId: problem.id,
              assignedAt: matchingPending.assignedAt ?? solvedAt,
              completedAt: solvedAt,
            },
          });
          matchingPending.status = "completed";
          matchingPending.problemId = problem.id;
        }
      }
    }

    newlySolved.push({
      leetcodeId: problem.leetcodeId,
      title: problem.title,
      difficulty: problem.difficulty,
      patternName: problem.pattern.name,
      wasActiveCard,
    });
  }

  await prisma.syncLog.create({
    data: {
      userId,
      username: matchedUser.username,
      fetchedCount: submissions.length,
      matchedCount: matchedProblems.length,
      newlySolvedCount: newlySolved.length,
    },
  });

  return {
    ok: true,
    username: matchedUser.username,
    fetchedCount: submissions.length,
    matchedCount: matchedProblems.length,
    newlySolvedCount: newlySolved.length,
    newlySolved,
    profile: profileStats,
    syncedAt: now.toISOString(),
  };
}
