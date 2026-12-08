export class Ballot {
  constructor(
    public id: string,
    public title: string,
    public description: string,
    public startDate: Date,
    public endDate: Date,
    public status: 'active' | 'closed'
  ) {}
}

export class Vote {
  constructor(
    public id: string,
    public ballotId: string,
    public userId: string,
    public optionId: string,
    public timestamp: Date
  ) {}
}

export class BallotResult {
  constructor(
    public ballotId: string,
    public totalVotes: number,
    public options: { id: string; label: string; votes: number; percentage: number }[]
  ) {}
}
