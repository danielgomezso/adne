export interface ProfileInput {
  fullName: string;
  studentNumber: string;
  email: string;
  nationalId: string | null;
  defaultPassingGrade: number;
}

export interface Profile extends ProfileInput {
  id: string;
  demo: boolean;
}

export interface RegisterInput extends Omit<ProfileInput, 'nationalId'> {
  password: string;
}

export interface AuthSession {
  accessToken: string;
  tokenType: 'Bearer';
  expiresAt: string;
  profile: Profile;
}
