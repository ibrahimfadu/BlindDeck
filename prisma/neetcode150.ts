export interface PatternSeed {
  slug: string;
  name: string;
  description: string;
  sortOrder: number;
}

export interface ProblemSeed {
  leetcodeId: number;
  title: string;
  titleSlug: string;
  difficulty: "Easy" | "Medium" | "Hard";
  patternSlug: string;
}

export const PATTERNS: PatternSeed[] = [
  {
    slug: "arrays-hashing",
    name: "Arrays & Hashing",
    description: "Hash maps, sets, frequency counting, and prefix/suffix arrays.",
    sortOrder: 1,
  },
  {
    slug: "two-pointers",
    name: "Two Pointers",
    description: "Converging or coordinated pointers on sorted or sequential data.",
    sortOrder: 2,
  },
  {
    slug: "sliding-window",
    name: "Sliding Window",
    description: "Dynamic or fixed contiguous subarrays and substring windows.",
    sortOrder: 3,
  },
  {
    slug: "stack",
    name: "Stack",
    description: "LIFO state tracking, monotonic stacks, and expression parsing.",
    sortOrder: 4,
  },
  {
    slug: "binary-search",
    name: "Binary Search",
    description: "Logarithmic search on sorted spaces or monotonic answer predicates.",
    sortOrder: 5,
  },
  {
    slug: "linked-list",
    name: "Linked List",
    description: "Pointer rewiring, fast/slow runners, dummy heads, and caches.",
    sortOrder: 6,
  },
  {
    slug: "trees",
    name: "Trees",
    description: "Binary trees, BST invariants, DFS recursion, and BFS traversals.",
    sortOrder: 7,
  },
  {
    slug: "tries",
    name: "Tries",
    description: "Prefix trees for efficient string lookup and dictionary pruning.",
    sortOrder: 8,
  },
  {
    slug: "heap-priority-queue",
    name: "Heap / Priority Queue",
    description: "Top-K maintenance, streaming medians, and greedy scheduling.",
    sortOrder: 9,
  },
  {
    slug: "backtracking",
    name: "Backtracking",
    description: "Exhaustive decision-tree search with state undo and pruning.",
    sortOrder: 10,
  },
  {
    slug: "graphs",
    name: "Graphs",
    description: "BFS/DFS traversal, topological sort, union-find, and multi-source flood.",
    sortOrder: 11,
  },
  {
    slug: "advanced-graphs",
    name: "Advanced Graphs",
    description: "Shortest paths, minimum spanning trees, and Eulerian paths.",
    sortOrder: 12,
  },
  {
    slug: "1d-dp",
    name: "1-D Dynamic Programming",
    description: "Linear recurrence relations, memoization, and rolling state transitions.",
    sortOrder: 13,
  },
  {
    slug: "2d-dp",
    name: "2-D Dynamic Programming",
    description: "Grid, sequence-pair, and knapsack DP tables.",
    sortOrder: 14,
  },
  {
    slug: "greedy",
    name: "Greedy",
    description: "Locally optimal choices that preserve global optimality.",
    sortOrder: 15,
  },
  {
    slug: "intervals",
    name: "Intervals",
    description: "Sorting, merging, sweep-lines, and overlap scheduling.",
    sortOrder: 16,
  },
  {
    slug: "math-geometry",
    name: "Math & Geometry",
    description: "Matrix transforms, number theory, arithmetic simulation, and coordinates.",
    sortOrder: 17,
  },
  {
    slug: "bit-manipulation",
    name: "Bit Manipulation",
    description: "XOR cancellation, bitmasks, shifts, and binary arithmetic.",
    sortOrder: 18,
  },
];

export const NEETCODE_150: ProblemSeed[] = [
  // Arrays & Hashing (9)
  { leetcodeId: 217, title: "Contains Duplicate", titleSlug: "contains-duplicate", difficulty: "Easy", patternSlug: "arrays-hashing" },
  { leetcodeId: 242, title: "Valid Anagram", titleSlug: "valid-anagram", difficulty: "Easy", patternSlug: "arrays-hashing" },
  { leetcodeId: 1, title: "Two Sum", titleSlug: "two-sum", difficulty: "Easy", patternSlug: "arrays-hashing" },
  { leetcodeId: 49, title: "Group Anagrams", titleSlug: "group-anagrams", difficulty: "Medium", patternSlug: "arrays-hashing" },
  { leetcodeId: 347, title: "Top K Frequent Elements", titleSlug: "top-k-frequent-elements", difficulty: "Medium", patternSlug: "arrays-hashing" },
  { leetcodeId: 271, title: "Encode and Decode Strings", titleSlug: "encode-and-decode-strings", difficulty: "Medium", patternSlug: "arrays-hashing" },
  { leetcodeId: 238, title: "Product of Array Except Self", titleSlug: "product-of-array-except-self", difficulty: "Medium", patternSlug: "arrays-hashing" },
  { leetcodeId: 36, title: "Valid Sudoku", titleSlug: "valid-sudoku", difficulty: "Medium", patternSlug: "arrays-hashing" },
  { leetcodeId: 128, title: "Longest Consecutive Sequence", titleSlug: "longest-consecutive-sequence", difficulty: "Medium", patternSlug: "arrays-hashing" },

  // Two Pointers (5)
  { leetcodeId: 125, title: "Valid Palindrome", titleSlug: "valid-palindrome", difficulty: "Easy", patternSlug: "two-pointers" },
  { leetcodeId: 167, title: "Two Sum II - Input Array Is Sorted", titleSlug: "two-sum-ii-input-array-is-sorted", difficulty: "Medium", patternSlug: "two-pointers" },
  { leetcodeId: 15, title: "3Sum", titleSlug: "3sum", difficulty: "Medium", patternSlug: "two-pointers" },
  { leetcodeId: 11, title: "Container With Most Water", titleSlug: "container-with-most-water", difficulty: "Medium", patternSlug: "two-pointers" },
  { leetcodeId: 42, title: "Trapping Rain Water", titleSlug: "trapping-rain-water", difficulty: "Hard", patternSlug: "two-pointers" },

  // Sliding Window (6)
  { leetcodeId: 121, title: "Best Time to Buy and Sell Stock", titleSlug: "best-time-to-buy-and-sell-stock", difficulty: "Easy", patternSlug: "sliding-window" },
  { leetcodeId: 3, title: "Longest Substring Without Repeating Characters", titleSlug: "longest-substring-without-repeating-characters", difficulty: "Medium", patternSlug: "sliding-window" },
  { leetcodeId: 424, title: "Longest Repeating Character Replacement", titleSlug: "longest-repeating-character-replacement", difficulty: "Medium", patternSlug: "sliding-window" },
  { leetcodeId: 567, title: "Permutation in String", titleSlug: "permutation-in-string", difficulty: "Medium", patternSlug: "sliding-window" },
  { leetcodeId: 76, title: "Minimum Window Substring", titleSlug: "minimum-window-substring", difficulty: "Hard", patternSlug: "sliding-window" },
  { leetcodeId: 239, title: "Sliding Window Maximum", titleSlug: "sliding-window-maximum", difficulty: "Hard", patternSlug: "sliding-window" },

  // Stack (7)
  { leetcodeId: 20, title: "Valid Parentheses", titleSlug: "valid-parentheses", difficulty: "Easy", patternSlug: "stack" },
  { leetcodeId: 155, title: "Min Stack", titleSlug: "min-stack", difficulty: "Medium", patternSlug: "stack" },
  { leetcodeId: 150, title: "Evaluate Reverse Polish Notation", titleSlug: "evaluate-reverse-polish-notation", difficulty: "Medium", patternSlug: "stack" },
  { leetcodeId: 22, title: "Generate Parentheses", titleSlug: "generate-parentheses", difficulty: "Medium", patternSlug: "stack" },
  { leetcodeId: 739, title: "Daily Temperatures", titleSlug: "daily-temperatures", difficulty: "Medium", patternSlug: "stack" },
  { leetcodeId: 853, title: "Car Fleet", titleSlug: "car-fleet", difficulty: "Medium", patternSlug: "stack" },
  { leetcodeId: 84, title: "Largest Rectangle in Histogram", titleSlug: "largest-rectangle-in-histogram", difficulty: "Hard", patternSlug: "stack" },

  // Binary Search (7)
  { leetcodeId: 704, title: "Binary Search", titleSlug: "binary-search", difficulty: "Easy", patternSlug: "binary-search" },
  { leetcodeId: 74, title: "Search a 2D Matrix", titleSlug: "search-a-2d-matrix", difficulty: "Medium", patternSlug: "binary-search" },
  { leetcodeId: 875, title: "Koko Eating Bananas", titleSlug: "koko-eating-bananas", difficulty: "Medium", patternSlug: "binary-search" },
  { leetcodeId: 153, title: "Find Minimum in Rotated Sorted Array", titleSlug: "find-minimum-in-rotated-sorted-array", difficulty: "Medium", patternSlug: "binary-search" },
  { leetcodeId: 33, title: "Search in Rotated Sorted Array", titleSlug: "search-in-rotated-sorted-array", difficulty: "Medium", patternSlug: "binary-search" },
  { leetcodeId: 981, title: "Time Based Key-Value Store", titleSlug: "time-based-key-value-store", difficulty: "Medium", patternSlug: "binary-search" },
  { leetcodeId: 4, title: "Median of Two Sorted Arrays", titleSlug: "median-of-two-sorted-arrays", difficulty: "Hard", patternSlug: "binary-search" },

  // Linked List (11)
  { leetcodeId: 206, title: "Reverse Linked List", titleSlug: "reverse-linked-list", difficulty: "Easy", patternSlug: "linked-list" },
  { leetcodeId: 21, title: "Merge Two Sorted Lists", titleSlug: "merge-two-sorted-lists", difficulty: "Easy", patternSlug: "linked-list" },
  { leetcodeId: 143, title: "Reorder List", titleSlug: "reorder-list", difficulty: "Medium", patternSlug: "linked-list" },
  { leetcodeId: 19, title: "Remove Nth Node From End of List", titleSlug: "remove-nth-node-from-end-of-list", difficulty: "Medium", patternSlug: "linked-list" },
  { leetcodeId: 138, title: "Copy List with Random Pointer", titleSlug: "copy-list-with-random-pointer", difficulty: "Medium", patternSlug: "linked-list" },
  { leetcodeId: 2, title: "Add Two Numbers", titleSlug: "add-two-numbers", difficulty: "Medium", patternSlug: "linked-list" },
  { leetcodeId: 141, title: "Linked List Cycle", titleSlug: "linked-list-cycle", difficulty: "Easy", patternSlug: "linked-list" },
  { leetcodeId: 287, title: "Find the Duplicate Number", titleSlug: "find-the-duplicate-number", difficulty: "Medium", patternSlug: "linked-list" },
  { leetcodeId: 146, title: "LRU Cache", titleSlug: "lru-cache", difficulty: "Medium", patternSlug: "linked-list" },
  { leetcodeId: 23, title: "Merge k Sorted Lists", titleSlug: "merge-k-sorted-lists", difficulty: "Hard", patternSlug: "linked-list" },
  { leetcodeId: 25, title: "Reverse Nodes in k-Group", titleSlug: "reverse-nodes-in-k-group", difficulty: "Hard", patternSlug: "linked-list" },

  // Trees (15)
  { leetcodeId: 226, title: "Invert Binary Tree", titleSlug: "invert-binary-tree", difficulty: "Easy", patternSlug: "trees" },
  { leetcodeId: 104, title: "Maximum Depth of Binary Tree", titleSlug: "maximum-depth-of-binary-tree", difficulty: "Easy", patternSlug: "trees" },
  { leetcodeId: 543, title: "Diameter of Binary Tree", titleSlug: "diameter-of-binary-tree", difficulty: "Easy", patternSlug: "trees" },
  { leetcodeId: 110, title: "Balanced Binary Tree", titleSlug: "balanced-binary-tree", difficulty: "Easy", patternSlug: "trees" },
  { leetcodeId: 100, title: "Same Tree", titleSlug: "same-tree", difficulty: "Easy", patternSlug: "trees" },
  { leetcodeId: 572, title: "Subtree of Another Tree", titleSlug: "subtree-of-another-tree", difficulty: "Easy", patternSlug: "trees" },
  { leetcodeId: 235, title: "Lowest Common Ancestor of a Binary Search Tree", titleSlug: "lowest-common-ancestor-of-a-binary-search-tree", difficulty: "Medium", patternSlug: "trees" },
  { leetcodeId: 102, title: "Binary Tree Level Order Traversal", titleSlug: "binary-tree-level-order-traversal", difficulty: "Medium", patternSlug: "trees" },
  { leetcodeId: 199, title: "Binary Tree Right Side View", titleSlug: "binary-tree-right-side-view", difficulty: "Medium", patternSlug: "trees" },
  { leetcodeId: 1448, title: "Count Good Nodes in Binary Tree", titleSlug: "count-good-nodes-in-binary-tree", difficulty: "Medium", patternSlug: "trees" },
  { leetcodeId: 98, title: "Validate Binary Search Tree", titleSlug: "validate-binary-search-tree", difficulty: "Medium", patternSlug: "trees" },
  { leetcodeId: 230, title: "Kth Smallest Element in a BST", titleSlug: "kth-smallest-element-in-a-bst", difficulty: "Medium", patternSlug: "trees" },
  { leetcodeId: 105, title: "Construct Binary Tree from Preorder and Inorder Traversal", titleSlug: "construct-binary-tree-from-preorder-and-inorder-traversal", difficulty: "Medium", patternSlug: "trees" },
  { leetcodeId: 124, title: "Binary Tree Maximum Path Sum", titleSlug: "binary-tree-maximum-path-sum", difficulty: "Hard", patternSlug: "trees" },
  { leetcodeId: 297, title: "Serialize and Deserialize Binary Tree", titleSlug: "serialize-and-deserialize-binary-tree", difficulty: "Hard", patternSlug: "trees" },

  // Tries (3)
  { leetcodeId: 208, title: "Implement Trie (Prefix Tree)", titleSlug: "implement-trie-prefix-tree", difficulty: "Medium", patternSlug: "tries" },
  { leetcodeId: 211, title: "Design Add and Search Words Data Structure", titleSlug: "design-add-and-search-words-data-structure", difficulty: "Medium", patternSlug: "tries" },
  { leetcodeId: 212, title: "Word Search II", titleSlug: "word-search-ii", difficulty: "Hard", patternSlug: "tries" },

  // Heap / Priority Queue (7)
  { leetcodeId: 703, title: "Kth Largest Element in a Stream", titleSlug: "kth-largest-element-in-a-stream", difficulty: "Easy", patternSlug: "heap-priority-queue" },
  { leetcodeId: 1046, title: "Last Stone Weight", titleSlug: "last-stone-weight", difficulty: "Easy", patternSlug: "heap-priority-queue" },
  { leetcodeId: 973, title: "K Closest Points to Origin", titleSlug: "k-closest-points-to-origin", difficulty: "Medium", patternSlug: "heap-priority-queue" },
  { leetcodeId: 215, title: "Kth Largest Element in an Array", titleSlug: "kth-largest-element-in-an-array", difficulty: "Medium", patternSlug: "heap-priority-queue" },
  { leetcodeId: 621, title: "Task Scheduler", titleSlug: "task-scheduler", difficulty: "Medium", patternSlug: "heap-priority-queue" },
  { leetcodeId: 355, title: "Design Twitter", titleSlug: "design-twitter", difficulty: "Medium", patternSlug: "heap-priority-queue" },
  { leetcodeId: 295, title: "Find Median from Data Stream", titleSlug: "find-median-from-data-stream", difficulty: "Hard", patternSlug: "heap-priority-queue" },

  // Backtracking (9)
  { leetcodeId: 78, title: "Subsets", titleSlug: "subsets", difficulty: "Medium", patternSlug: "backtracking" },
  { leetcodeId: 39, title: "Combination Sum", titleSlug: "combination-sum", difficulty: "Medium", patternSlug: "backtracking" },
  { leetcodeId: 46, title: "Permutations", titleSlug: "permutations", difficulty: "Medium", patternSlug: "backtracking" },
  { leetcodeId: 90, title: "Subsets II", titleSlug: "subsets-ii", difficulty: "Medium", patternSlug: "backtracking" },
  { leetcodeId: 40, title: "Combination Sum II", titleSlug: "combination-sum-ii", difficulty: "Medium", patternSlug: "backtracking" },
  { leetcodeId: 79, title: "Word Search", titleSlug: "word-search", difficulty: "Medium", patternSlug: "backtracking" },
  { leetcodeId: 131, title: "Palindrome Partitioning", titleSlug: "palindrome-partitioning", difficulty: "Medium", patternSlug: "backtracking" },
  { leetcodeId: 17, title: "Letter Combinations of a Phone Number", titleSlug: "letter-combinations-of-a-phone-number", difficulty: "Medium", patternSlug: "backtracking" },
  { leetcodeId: 51, title: "N-Queens", titleSlug: "n-queens", difficulty: "Hard", patternSlug: "backtracking" },

  // Graphs (13)
  { leetcodeId: 200, title: "Number of Islands", titleSlug: "number-of-islands", difficulty: "Medium", patternSlug: "graphs" },
  { leetcodeId: 695, title: "Max Area of Island", titleSlug: "max-area-of-island", difficulty: "Medium", patternSlug: "graphs" },
  { leetcodeId: 133, title: "Clone Graph", titleSlug: "clone-graph", difficulty: "Medium", patternSlug: "graphs" },
  { leetcodeId: 286, title: "Walls and Gates", titleSlug: "walls-and-gates", difficulty: "Medium", patternSlug: "graphs" },
  { leetcodeId: 994, title: "Rotting Oranges", titleSlug: "rotting-oranges", difficulty: "Medium", patternSlug: "graphs" },
  { leetcodeId: 417, title: "Pacific Atlantic Water Flow", titleSlug: "pacific-atlantic-water-flow", difficulty: "Medium", patternSlug: "graphs" },
  { leetcodeId: 130, title: "Surrounded Regions", titleSlug: "surrounded-regions", difficulty: "Medium", patternSlug: "graphs" },
  { leetcodeId: 207, title: "Course Schedule", titleSlug: "course-schedule", difficulty: "Medium", patternSlug: "graphs" },
  { leetcodeId: 210, title: "Course Schedule II", titleSlug: "course-schedule-ii", difficulty: "Medium", patternSlug: "graphs" },
  { leetcodeId: 261, title: "Graph Valid Tree", titleSlug: "graph-valid-tree", difficulty: "Medium", patternSlug: "graphs" },
  { leetcodeId: 323, title: "Number of Connected Components in an Undirected Graph", titleSlug: "number-of-connected-components-in-an-undirected-graph", difficulty: "Medium", patternSlug: "graphs" },
  { leetcodeId: 684, title: "Redundant Connection", titleSlug: "redundant-connection", difficulty: "Medium", patternSlug: "graphs" },
  { leetcodeId: 127, title: "Word Ladder", titleSlug: "word-ladder", difficulty: "Hard", patternSlug: "graphs" },

  // Advanced Graphs (6)
  { leetcodeId: 332, title: "Reconstruct Itinerary", titleSlug: "reconstruct-itinerary", difficulty: "Hard", patternSlug: "advanced-graphs" },
  { leetcodeId: 1584, title: "Min Cost to Connect All Points", titleSlug: "min-cost-to-connect-all-points", difficulty: "Medium", patternSlug: "advanced-graphs" },
  { leetcodeId: 743, title: "Network Delay Time", titleSlug: "network-delay-time", difficulty: "Medium", patternSlug: "advanced-graphs" },
  { leetcodeId: 778, title: "Swim in Rising Water", titleSlug: "swim-in-rising-water", difficulty: "Hard", patternSlug: "advanced-graphs" },
  { leetcodeId: 269, title: "Alien Dictionary", titleSlug: "alien-dictionary", difficulty: "Hard", patternSlug: "advanced-graphs" },
  { leetcodeId: 787, title: "Cheapest Flights Within K Stops", titleSlug: "cheapest-flights-within-k-stops", difficulty: "Medium", patternSlug: "advanced-graphs" },

  // 1-D Dynamic Programming (12)
  { leetcodeId: 70, title: "Climbing Stairs", titleSlug: "climbing-stairs", difficulty: "Easy", patternSlug: "1d-dp" },
  { leetcodeId: 746, title: "Min Cost Climbing Stairs", titleSlug: "min-cost-climbing-stairs", difficulty: "Easy", patternSlug: "1d-dp" },
  { leetcodeId: 198, title: "House Robber", titleSlug: "house-robber", difficulty: "Medium", patternSlug: "1d-dp" },
  { leetcodeId: 213, title: "House Robber II", titleSlug: "house-robber-ii", difficulty: "Medium", patternSlug: "1d-dp" },
  { leetcodeId: 5, title: "Longest Palindromic Substring", titleSlug: "longest-palindromic-substring", difficulty: "Medium", patternSlug: "1d-dp" },
  { leetcodeId: 647, title: "Palindromic Substrings", titleSlug: "palindromic-substrings", difficulty: "Medium", patternSlug: "1d-dp" },
  { leetcodeId: 91, title: "Decode Ways", titleSlug: "decode-ways", difficulty: "Medium", patternSlug: "1d-dp" },
  { leetcodeId: 322, title: "Coin Change", titleSlug: "coin-change", difficulty: "Medium", patternSlug: "1d-dp" },
  { leetcodeId: 152, title: "Maximum Product Subarray", titleSlug: "maximum-product-subarray", difficulty: "Medium", patternSlug: "1d-dp" },
  { leetcodeId: 139, title: "Word Break", titleSlug: "word-break", difficulty: "Medium", patternSlug: "1d-dp" },
  { leetcodeId: 300, title: "Longest Increasing Subsequence", titleSlug: "longest-increasing-subsequence", difficulty: "Medium", patternSlug: "1d-dp" },
  { leetcodeId: 416, title: "Partition Equal Subset Sum", titleSlug: "partition-equal-subset-sum", difficulty: "Medium", patternSlug: "1d-dp" },

  // 2-D Dynamic Programming (11)
  { leetcodeId: 62, title: "Unique Paths", titleSlug: "unique-paths", difficulty: "Medium", patternSlug: "2d-dp" },
  { leetcodeId: 1143, title: "Longest Common Subsequence", titleSlug: "longest-common-subsequence", difficulty: "Medium", patternSlug: "2d-dp" },
  { leetcodeId: 309, title: "Best Time to Buy and Sell Stock with Cooldown", titleSlug: "best-time-to-buy-and-sell-stock-with-cooldown", difficulty: "Medium", patternSlug: "2d-dp" },
  { leetcodeId: 518, title: "Coin Change II", titleSlug: "coin-change-ii", difficulty: "Medium", patternSlug: "2d-dp" },
  { leetcodeId: 494, title: "Target Sum", titleSlug: "target-sum", difficulty: "Medium", patternSlug: "2d-dp" },
  { leetcodeId: 97, title: "Interleaving String", titleSlug: "interleaving-string", difficulty: "Medium", patternSlug: "2d-dp" },
  { leetcodeId: 329, title: "Longest Increasing Path in a Matrix", titleSlug: "longest-increasing-path-in-a-matrix", difficulty: "Hard", patternSlug: "2d-dp" },
  { leetcodeId: 115, title: "Distinct Subsequences", titleSlug: "distinct-subsequences", difficulty: "Hard", patternSlug: "2d-dp" },
  { leetcodeId: 72, title: "Edit Distance", titleSlug: "edit-distance", difficulty: "Medium", patternSlug: "2d-dp" },
  { leetcodeId: 312, title: "Burst Balloons", titleSlug: "burst-balloons", difficulty: "Hard", patternSlug: "2d-dp" },
  { leetcodeId: 10, title: "Regular Expression Matching", titleSlug: "regular-expression-matching", difficulty: "Hard", patternSlug: "2d-dp" },

  // Greedy (8)
  { leetcodeId: 53, title: "Maximum Subarray", titleSlug: "maximum-subarray", difficulty: "Medium", patternSlug: "greedy" },
  { leetcodeId: 55, title: "Jump Game", titleSlug: "jump-game", difficulty: "Medium", patternSlug: "greedy" },
  { leetcodeId: 45, title: "Jump Game II", titleSlug: "jump-game-ii", difficulty: "Medium", patternSlug: "greedy" },
  { leetcodeId: 134, title: "Gas Station", titleSlug: "gas-station", difficulty: "Medium", patternSlug: "greedy" },
  { leetcodeId: 846, title: "Hand of Straights", titleSlug: "hand-of-straights", difficulty: "Medium", patternSlug: "greedy" },
  { leetcodeId: 1899, title: "Merge Triplets to Form Target Triplet", titleSlug: "merge-triplets-to-form-target-triplet", difficulty: "Medium", patternSlug: "greedy" },
  { leetcodeId: 763, title: "Partition Labels", titleSlug: "partition-labels", difficulty: "Medium", patternSlug: "greedy" },
  { leetcodeId: 678, title: "Valid Parenthesis String", titleSlug: "valid-parenthesis-string", difficulty: "Medium", patternSlug: "greedy" },

  // Intervals (6)
  { leetcodeId: 57, title: "Insert Interval", titleSlug: "insert-interval", difficulty: "Medium", patternSlug: "intervals" },
  { leetcodeId: 56, title: "Merge Intervals", titleSlug: "merge-intervals", difficulty: "Medium", patternSlug: "intervals" },
  { leetcodeId: 435, title: "Non-overlapping Intervals", titleSlug: "non-overlapping-intervals", difficulty: "Medium", patternSlug: "intervals" },
  { leetcodeId: 252, title: "Meeting Rooms", titleSlug: "meeting-rooms", difficulty: "Easy", patternSlug: "intervals" },
  { leetcodeId: 253, title: "Meeting Rooms II", titleSlug: "meeting-rooms-ii", difficulty: "Medium", patternSlug: "intervals" },
  { leetcodeId: 1851, title: "Minimum Interval to Include Each Query", titleSlug: "minimum-interval-to-include-each-query", difficulty: "Hard", patternSlug: "intervals" },

  // Math & Geometry (8)
  { leetcodeId: 48, title: "Rotate Image", titleSlug: "rotate-image", difficulty: "Medium", patternSlug: "math-geometry" },
  { leetcodeId: 54, title: "Spiral Matrix", titleSlug: "spiral-matrix", difficulty: "Medium", patternSlug: "math-geometry" },
  { leetcodeId: 73, title: "Set Matrix Zeroes", titleSlug: "set-matrix-zeroes", difficulty: "Medium", patternSlug: "math-geometry" },
  { leetcodeId: 202, title: "Happy Number", titleSlug: "happy-number", difficulty: "Easy", patternSlug: "math-geometry" },
  { leetcodeId: 66, title: "Plus One", titleSlug: "plus-one", difficulty: "Easy", patternSlug: "math-geometry" },
  { leetcodeId: 50, title: "Pow(x, n)", titleSlug: "powx-n", difficulty: "Medium", patternSlug: "math-geometry" },
  { leetcodeId: 43, title: "Multiply Strings", titleSlug: "multiply-strings", difficulty: "Medium", patternSlug: "math-geometry" },
  { leetcodeId: 2013, title: "Detect Squares", titleSlug: "detect-squares", difficulty: "Medium", patternSlug: "math-geometry" },

  // Bit Manipulation (7)
  { leetcodeId: 136, title: "Single Number", titleSlug: "single-number", difficulty: "Easy", patternSlug: "bit-manipulation" },
  { leetcodeId: 191, title: "Number of 1 Bits", titleSlug: "number-of-1-bits", difficulty: "Easy", patternSlug: "bit-manipulation" },
  { leetcodeId: 338, title: "Counting Bits", titleSlug: "counting-bits", difficulty: "Easy", patternSlug: "bit-manipulation" },
  { leetcodeId: 190, title: "Reverse Bits", titleSlug: "reverse-bits", difficulty: "Easy", patternSlug: "bit-manipulation" },
  { leetcodeId: 268, title: "Missing Number", titleSlug: "missing-number", difficulty: "Easy", patternSlug: "bit-manipulation" },
  { leetcodeId: 371, title: "Sum of Two Integers", titleSlug: "sum-of-two-integers", difficulty: "Medium", patternSlug: "bit-manipulation" },
  { leetcodeId: 7, title: "Reverse Integer", titleSlug: "reverse-integer", difficulty: "Medium", patternSlug: "bit-manipulation" },
];
