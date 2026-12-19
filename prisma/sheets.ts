import type { ProblemSeed } from "./neetcode150";

export interface SheetSeed {
  slug: string;
  name: string;
  description: string;
  sortOrder: number;
  leetcodeIds: number[];
}

/**
 * Additional classic LeetCode problems from Striver's SDE Sheet & Grind 75
 * that are not already in NeetCode 150 (all mapped to our 18 core patterns).
 */
export const EXTRA_PROBLEMS: ProblemSeed[] = [
  // Arrays & Hashing
  { leetcodeId: 118, title: "Pascal's Triangle", titleSlug: "pascals-triangle", difficulty: "Easy", patternSlug: "arrays-hashing" },
  { leetcodeId: 31, title: "Next Permutation", titleSlug: "next-permutation", difficulty: "Medium", patternSlug: "arrays-hashing" },
  { leetcodeId: 75, title: "Sort Colors", titleSlug: "sort-colors", difficulty: "Medium", patternSlug: "arrays-hashing" },
  { leetcodeId: 169, title: "Majority Element", titleSlug: "majority-element", difficulty: "Easy", patternSlug: "arrays-hashing" },
  { leetcodeId: 229, title: "Majority Element II", titleSlug: "majority-element-ii", difficulty: "Medium", patternSlug: "arrays-hashing" },
  { leetcodeId: 18, title: "4Sum", titleSlug: "4sum", difficulty: "Medium", patternSlug: "two-pointers" },
  { leetcodeId: 383, title: "Ransom Note", titleSlug: "ransom-note", difficulty: "Easy", patternSlug: "arrays-hashing" },
  { leetcodeId: 14, title: "Longest Common Prefix", titleSlug: "longest-common-prefix", difficulty: "Easy", patternSlug: "arrays-hashing" },
  { leetcodeId: 493, title: "Reverse Pairs", titleSlug: "reverse-pairs", difficulty: "Hard", patternSlug: "binary-search" },

  // Two Pointers / Sliding Window
  { leetcodeId: 88, title: "Merge Sorted Array", titleSlug: "merge-sorted-array", difficulty: "Easy", patternSlug: "two-pointers" },
  { leetcodeId: 26, title: "Remove Duplicates from Sorted Array", titleSlug: "remove-duplicates-from-sorted-array", difficulty: "Easy", patternSlug: "two-pointers" },
  { leetcodeId: 485, title: "Max Consecutive Ones", titleSlug: "max-consecutive-ones", difficulty: "Easy", patternSlug: "sliding-window" },
  { leetcodeId: 151, title: "Reverse Words in a String", titleSlug: "reverse-words-in-a-string", difficulty: "Medium", patternSlug: "two-pointers" },
  { leetcodeId: 438, title: "Find All Anagrams in a String", titleSlug: "find-all-anagrams-in-a-string", difficulty: "Medium", patternSlug: "sliding-window" },
  { leetcodeId: 28, title: "Find the Index of the First Occurrence in a String", titleSlug: "find-the-index-of-the-first-occurrence-in-a-string", difficulty: "Easy", patternSlug: "sliding-window" },
  { leetcodeId: 165, title: "Compare Version Numbers", titleSlug: "compare-version-numbers", difficulty: "Medium", patternSlug: "two-pointers" },
  { leetcodeId: 38, title: "Count and Say", titleSlug: "count-and-say", difficulty: "Medium", patternSlug: "arrays-hashing" },
  { leetcodeId: 8, title: "String to Integer (atoi)", titleSlug: "string-to-integer-atoi", difficulty: "Medium", patternSlug: "math-geometry" },
  { leetcodeId: 13, title: "Roman to Integer", titleSlug: "roman-to-integer", difficulty: "Easy", patternSlug: "arrays-hashing" },
  { leetcodeId: 409, title: "Longest Palindrome", titleSlug: "longest-palindrome", difficulty: "Easy", patternSlug: "arrays-hashing" },
  { leetcodeId: 24, title: "Swap Nodes in Pairs", titleSlug: "swap-nodes-in-pairs", difficulty: "Medium", patternSlug: "linked-list" },

  // Linked List
  { leetcodeId: 876, title: "Middle of the Linked List", titleSlug: "middle-of-the-linked-list", difficulty: "Easy", patternSlug: "linked-list" },
  { leetcodeId: 237, title: "Delete Node in a Linked List", titleSlug: "delete-node-in-a-linked-list", difficulty: "Medium", patternSlug: "linked-list" },
  { leetcodeId: 160, title: "Intersection of Two Linked Lists", titleSlug: "intersection-of-two-linked-lists", difficulty: "Easy", patternSlug: "linked-list" },
  { leetcodeId: 234, title: "Palindrome Linked List", titleSlug: "palindrome-linked-list", difficulty: "Easy", patternSlug: "linked-list" },
  { leetcodeId: 142, title: "Linked List Cycle II", titleSlug: "linked-list-cycle-ii", difficulty: "Medium", patternSlug: "linked-list" },
  { leetcodeId: 61, title: "Rotate List", titleSlug: "rotate-list", difficulty: "Medium", patternSlug: "linked-list" },
  { leetcodeId: 460, title: "LFU Cache", titleSlug: "lfu-cache", difficulty: "Hard", patternSlug: "linked-list" },

  // Stack & Queue
  { leetcodeId: 232, title: "Implement Queue using Stacks", titleSlug: "implement-queue-using-stacks", difficulty: "Easy", patternSlug: "stack" },
  { leetcodeId: 225, title: "Implement Stack using Queues", titleSlug: "implement-stack-using-queues", difficulty: "Easy", patternSlug: "stack" },
  { leetcodeId: 496, title: "Next Greater Element I", titleSlug: "next-greater-element-i", difficulty: "Easy", patternSlug: "stack" },
  { leetcodeId: 901, title: "Online Stock Span", titleSlug: "online-stock-span", difficulty: "Medium", patternSlug: "stack" },
  { leetcodeId: 224, title: "Basic Calculator", titleSlug: "basic-calculator", difficulty: "Hard", patternSlug: "stack" },

  // Binary Search
  { leetcodeId: 540, title: "Single Element in a Sorted Array", titleSlug: "single-element-in-a-sorted-array", difficulty: "Medium", patternSlug: "binary-search" },
  { leetcodeId: 278, title: "First Bad Version", titleSlug: "first-bad-version", difficulty: "Easy", patternSlug: "binary-search" },

  // Trees
  { leetcodeId: 94, title: "Binary Tree Inorder Traversal", titleSlug: "binary-tree-inorder-traversal", difficulty: "Easy", patternSlug: "trees" },
  { leetcodeId: 144, title: "Binary Tree Preorder Traversal", titleSlug: "binary-tree-preorder-traversal", difficulty: "Easy", patternSlug: "trees" },
  { leetcodeId: 145, title: "Binary Tree Postorder Traversal", titleSlug: "binary-tree-postorder-traversal", difficulty: "Easy", patternSlug: "trees" },
  { leetcodeId: 987, title: "Vertical Order Traversal of a Binary Tree", titleSlug: "vertical-order-traversal-of-a-binary-tree", difficulty: "Hard", patternSlug: "trees" },
  { leetcodeId: 662, title: "Maximum Width of Binary Tree", titleSlug: "maximum-width-of-binary-tree", difficulty: "Medium", patternSlug: "trees" },
  { leetcodeId: 103, title: "Binary Tree Zigzag Level Order Traversal", titleSlug: "binary-tree-zigzag-level-order-traversal", difficulty: "Medium", patternSlug: "trees" },
  { leetcodeId: 236, title: "Lowest Common Ancestor of a Binary Tree", titleSlug: "lowest-common-ancestor-of-a-binary-tree", difficulty: "Medium", patternSlug: "trees" },
  { leetcodeId: 101, title: "Symmetric Tree", titleSlug: "symmetric-tree", difficulty: "Easy", patternSlug: "trees" },
  { leetcodeId: 106, title: "Construct Binary Tree from Inorder and Postorder Traversal", titleSlug: "construct-binary-tree-from-inorder-and-postorder-traversal", difficulty: "Medium", patternSlug: "trees" },
  { leetcodeId: 114, title: "Flatten Binary Tree to Linked List", titleSlug: "flatten-binary-tree-to-linked-list", difficulty: "Medium", patternSlug: "trees" },
  { leetcodeId: 116, title: "Populating Next Right Pointers in Each Node", titleSlug: "populating-next-right-pointers-in-each-node", difficulty: "Medium", patternSlug: "trees" },
  { leetcodeId: 700, title: "Search in a Binary Search Tree", titleSlug: "search-in-a-binary-search-tree", difficulty: "Easy", patternSlug: "trees" },
  { leetcodeId: 108, title: "Convert Sorted Array to Binary Search Tree", titleSlug: "convert-sorted-array-to-binary-search-tree", difficulty: "Easy", patternSlug: "trees" },
  { leetcodeId: 173, title: "Binary Search Tree Iterator", titleSlug: "binary-search-tree-iterator", difficulty: "Medium", patternSlug: "trees" },
  { leetcodeId: 653, title: "Two Sum IV - Input is a BST", titleSlug: "two-sum-iv-input-is-a-bst", difficulty: "Easy", patternSlug: "trees" },
  { leetcodeId: 1373, title: "Maximum Sum BST in Binary Tree", titleSlug: "maximum-sum-bst-in-binary-tree", difficulty: "Hard", patternSlug: "trees" },

  // Backtracking / Recursion
  { leetcodeId: 60, title: "Permutation Sequence", titleSlug: "permutation-sequence", difficulty: "Hard", patternSlug: "backtracking" },
  { leetcodeId: 37, title: "Sudoku Solver", titleSlug: "sudoku-solver", difficulty: "Hard", patternSlug: "backtracking" },

  // Graphs
  { leetcodeId: 733, title: "Flood Fill", titleSlug: "flood-fill", difficulty: "Easy", patternSlug: "graphs" },
  { leetcodeId: 785, title: "Is Graph Bipartite?", titleSlug: "is-graph-bipartite", difficulty: "Medium", patternSlug: "graphs" },
  { leetcodeId: 542, title: "01 Matrix", titleSlug: "01-matrix", difficulty: "Medium", patternSlug: "graphs" },
  { leetcodeId: 721, title: "Accounts Merge", titleSlug: "accounts-merge", difficulty: "Medium", patternSlug: "graphs" },
  { leetcodeId: 310, title: "Minimum Height Trees", titleSlug: "minimum-height-trees", difficulty: "Medium", patternSlug: "graphs" },
  { leetcodeId: 1235, title: "Maximum Profit in Job Scheduling", titleSlug: "maximum-profit-in-job-scheduling", difficulty: "Hard", patternSlug: "1d-dp" },

  // Dynamic Programming
  { leetcodeId: 64, title: "Minimum Path Sum", titleSlug: "minimum-path-sum", difficulty: "Medium", patternSlug: "2d-dp" },
  { leetcodeId: 1547, title: "Minimum Cost to Cut a Stick", titleSlug: "minimum-cost-to-cut-a-stick", difficulty: "Hard", patternSlug: "2d-dp" },
  { leetcodeId: 887, title: "Super Egg Drop", titleSlug: "super-egg-drop", difficulty: "Hard", patternSlug: "2d-dp" },
  { leetcodeId: 63, title: "Unique Paths II", titleSlug: "unique-paths-ii", difficulty: "Medium", patternSlug: "2d-dp" },

  // Tries / Bit Manipulation / Math / Greedy
  { leetcodeId: 421, title: "Maximum XOR of Two Numbers in an Array", titleSlug: "maximum-xor-of-two-numbers-in-an-array", difficulty: "Medium", patternSlug: "tries" },
  { leetcodeId: 1707, title: "Maximum XOR With an Element From Array", titleSlug: "maximum-xor-with-an-element-from-array", difficulty: "Hard", patternSlug: "tries" },
  { leetcodeId: 455, title: "Assign Cookies", titleSlug: "assign-cookies", difficulty: "Easy", patternSlug: "greedy" },
  { leetcodeId: 67, title: "Add Binary", titleSlug: "add-binary", difficulty: "Easy", patternSlug: "bit-manipulation" },
  { leetcodeId: 292, title: "Nim Game", titleSlug: "nim-game", difficulty: "Easy", patternSlug: "math-geometry" },
  { leetcodeId: 214, title: "Shortest Palindrome", titleSlug: "shortest-palindrome", difficulty: "Hard", patternSlug: "sliding-window" },
];

export const BLIND_75_IDS: number[] = [
  // Arrays & Hashing
  217, 242, 1, 49, 347, 271, 238, 128,
  // Two Pointers
  125, 15, 11,
  // Sliding Window
  121, 3, 424, 76,
  // Stack
  20,
  // Binary Search
  153, 33,
  // Linked List
  206, 21, 143, 19, 141, 23,
  // Trees
  226, 104, 100, 572, 235, 102, 98, 230, 105, 124, 297,
  // Tries
  208, 211, 212,
  // Heap
  295,
  // Backtracking
  39, 79,
  // Graphs
  200, 133, 417, 207, 261, 323,
  // Advanced Graphs
  269,
  // 1-D DP
  70, 198, 213, 5, 647, 91, 322, 152, 139, 300,
  // 2-D DP
  62, 1143,
  // Greedy
  53, 55,
  // Intervals
  57, 56, 435, 252, 253,
  // Math & Geometry
  48, 54, 73,
  // Bit Manipulation
  191, 338, 190, 268, 371,
];

export const STRIVER_SDE_IDS: number[] = [
  // Arrays I–IV
  73, 118, 31, 53, 75, 121, 48, 56, 88, 287, 74, 50, 169, 229, 62, 493, 1, 18, 128, 3,
  // Linked List I–III
  206, 876, 21, 19, 2, 237, 160, 141, 25, 234, 142, 61, 138, 15, 42, 26, 485,
  // Greedy & Recursion & Backtracking
  455, 90, 39, 40, 131, 60, 46, 51, 37, 139,
  // Binary Search
  540, 33, 4,
  // Heaps
  215, 295, 347,
  // Stack & Queue
  225, 232, 20, 496, 146, 460, 84, 239, 155, 994, 901,
  // Strings
  151, 5, 13, 8, 14, 28, 214, 242, 38, 165,
  // Binary Trees & BST
  94, 144, 145, 987, 662, 102, 104, 110, 543, 100, 103, 124, 105, 106, 101, 114,
  116, 700, 108, 235, 98, 230, 173, 653, 1373, 297,
  // Graphs
  133, 207, 200, 785, 733,
  // Dynamic Programming
  152, 300, 1143, 72, 64, 322, 416, 1547, 887,
  // Tries
  208, 421, 1707,
  // Extra overlaps
  236, 199,
];

export const GRIND_75_IDS: number[] = [
  1, 20, 21, 121, 125, 226, 242, 704, 733, 235, 110, 141, 232, 278, 383, 70, 409, 206, 169, 67,
  543, 876, 104, 217, 53, 57, 542, 973, 3, 15, 102, 133, 150, 207, 208, 322, 238, 155, 98, 200,
  994, 33, 39, 46, 56, 236, 981, 721, 75, 139, 416, 8, 54, 78, 199, 5, 62, 105, 11, 17,
  79, 438, 310, 621, 146, 230, 76, 297, 42, 295, 127, 224, 1235, 23, 84,
];

export const SHEET_SEEDS: Omit<SheetSeed, "leetcodeIds">[] = [
  {
    slug: "neetcode-150",
    name: "NeetCode 150",
    description: "Complete 150-problem roadmap across all 18 core interview patterns.",
    sortOrder: 1,
  },
  {
    slug: "striver-sde",
    name: "Striver SDE Sheet",
    description: "Classic interview prep sheet curated by Striver (LeetCode problems).",
    sortOrder: 2,
  },
  {
    slug: "blind-75",
    name: "Blind 75",
    description: "High-yield 75 essential problems for fast interview revision.",
    sortOrder: 3,
  },
  {
    slug: "grind-75",
    name: "Grind 75",
    description: "Modernized 75-problem progression ordered by priority and topic.",
    sortOrder: 4,
  },
];
