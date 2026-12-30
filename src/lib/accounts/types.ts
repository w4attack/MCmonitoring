export interface PublicUser {
  id: string;
  username: string;
}

export interface UserCredentials {
  user: PublicUser;
  passwordHash: string;
}

export type CreateUserInput = {
  username: string;
  usernameKey: string;
  passwordHash: string;
};

export type CreateUserResult =
  | { outcome: "created"; user: PublicUser }
  | { outcome: "username_taken" };

export interface AccountRepository {
  createUser(input: CreateUserInput): Promise<CreateUserResult>;
  findCredentialsByUsernameKey(usernameKey: string): Promise<UserCredentials | null>;
  findCredentialsByUserId(userId: string): Promise<UserCredentials | null>;
  updatePassword(userId: string, passwordHash: string): Promise<boolean>;
  createSession(tokenHash: string, userId: string, expiresAt: Date): Promise<void>;
  findUserBySessionTokenHash(tokenHash: string, now: Date): Promise<PublicUser | null>;
  deleteSession(tokenHash: string): Promise<void>;
  deleteSessionsForUser(userId: string): Promise<void>;
}
