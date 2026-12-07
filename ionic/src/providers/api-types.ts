export type ApiStatus = string | number | boolean;

export interface LoginResponse {
  username: string;
  firstname: string;
  lastname: string;
  email: string;
  type: number;
  organizationID: number | null;
  accepted: number;
  accessToken: string;
}

export interface Organization {
  organizationID: number | string;
  organizationRegNo: string;
  organizationName: string;
  organizationAddress: string;
  organizationAccepted: number | string;
}

export interface UserSummary {
  username: string;
  firstname: string;
  lastname: string;
  email?: string;
  organizationID: number | string;
  votingBallotID?: number | string | null;
}

export interface UserDetails {
  username: string;
  firstname: string;
  lastname: string;
  email: string;
}

export interface Ballot {
  votingBallotID: number | string;
  organizationID: number | string;
  votingBallotName: string;
  votingBallotDescription: string;
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  image: string;
  noOfOptions: number | string;
}

export interface VotingOption {
  votingoptionID: number | string;
  votingBallotID: number | string;
  votingoptionName: string;
}

export interface BallotDetails {
  ballotName: string;
  ballotDescription: string;
  startDate: string;
  startTime: string;
  holdingHours: number;
  url: string;
}

export interface UserProfile {
  firstname: string;
  lastname: string;
  email: string;
}

export interface PasswordDetails {
  currentPassword: string;
  newPassword: string;
}
