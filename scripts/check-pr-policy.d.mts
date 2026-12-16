export type PolicyInput = {
  baseRef: string;
  headRef: string;
  commits: {sha: string; message: string}[];
};

export function validatePolicy(input: PolicyInput): string[];
