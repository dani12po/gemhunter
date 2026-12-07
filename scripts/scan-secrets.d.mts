export interface SecretFinding {
  file: string;
  name: string;
  match: string;
}

export declare function scanRepo(root?: string): SecretFinding[];
