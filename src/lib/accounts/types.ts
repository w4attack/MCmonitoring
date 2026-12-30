export interface PublicUser {
  id: string;
  username: string;
}

export interface UserCredentials {
  user: PublicUser;
  passwordHash: string;
}

export type RegisterUserInput = {
  username: string;
  usernameKey: string;
  passwordHash: string;
  tokenHash: string;
  expiresAt: Date;
};

export type RegisterUserResult =
  | { outcome: "created"; user: PublicUser }
  | { outcome: "username_taken" };

export type ChangePasswordWithSessionInput = {
  userId: string;
  passwordHash: string;
  tokenHash: string;
  expiresAt: Date;
};

export interface AccountRepository {
  createUserWithSession(input: RegisterUserInput): Promise<RegisterUserResult>;
  findCredentialsByUsernameKey(usernameKey: string): Promise<UserCredentials | null>;
  findCredentialsByUserId(userId: string): Promise<UserCredentials | null>;
  createSession(tokenHash: string, userId: string, expiresAt: Date): Promise<void>;
  findUserBySessionTokenHash(tokenHash: string, now: Date): Promise<PublicUser | null>;
  deleteSession(tokenHash: string): Promise<void>;
  deleteExpiredSessions(now: Date): Promise<void>;
  changePasswordWithSession(input: ChangePasswordWithSessionInput): Promise<boolean>;
}
