export class AdminAction {
  constructor(
    public id: string,
    public action: string,
    public timestamp: Date,
    public userId: string
  ) {}
}
