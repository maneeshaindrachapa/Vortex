import testDataRaw from '../fixtures/test-data.json';

/**
 * Test user and ballot type definitions
 */
export interface TestUser {
  id: number;
  username: string;
  password: string;
  firstname: string;
  lastname: string;
  email: string;
  type: number;
  role: 'admin' | 'manager' | 'employee';
  department: string;
  organizationID: number;
  accepted: number;
  isActive: boolean;
  createdAt: string;
}

export interface BallotOption {
  [key: string]: string | number;
}

export interface BallotFixture {
  id: number;
  title: string;
  description: string;
  organizationID: number;
  state: 'draft' | 'active' | 'completed' | 'cancelled';
  createdBy: number;
  options: string[];
  startDate: string;
  endDate: string;
  isOpen: boolean;
  results?: {
    [option: string]: number;
  };
  cancellationReason?: string;
  createdAt: string;
}

export interface Vote {
  id: number;
  ballotId: number;
  userId: number;
  optionIndex: number;
  createdAt: string;
}

export interface ScenarioData {
  users: TestUser[];
  ballots: BallotFixture[];
  votes?: Vote[];
}

export interface RawFixtures {
  users: TestUser[];
  ballots: BallotFixture[];
  votes?: Vote[];
}

/**
 * FixtureManager handles loading and accessing test fixtures
 */
export class FixtureManager {
  private static fixtures: RawFixtures = testDataRaw as RawFixtures;
  private usersByRole: Map<string, TestUser[]> = new Map();

  constructor() {
    this.indexUsersByRole();
  }

  /**
   * Index users by role for quick lookup
   */
  private indexUsersByRole(): void {
    const roles = new Map<string, TestUser[]>();

    for (const user of FixtureManager.fixtures.users) {
      if (!roles.has(user.role)) {
        roles.set(user.role, []);
      }
      roles.get(user.role)!.push(user);
    }

    this.usersByRole = roles;
  }

  /**
   * Get a specific user by role and index
   * @param role - User role (admin, manager, employee)
   * @param index - Zero-based index among users of that role
   * @returns TestUser or throws if not found
   */
  getUser(role: 'admin' | 'manager' | 'employee', index: number = 0): TestUser {
    const usersWithRole = this.usersByRole.get(role);
    if (!usersWithRole || index >= usersWithRole.length) {
      throw new Error(`No user found with role '${role}' at index ${index}`);
    }
    return usersWithRole[index];
  }

  /**
   * Get all users
   */
  getAllUsers(): TestUser[] {
    return FixtureManager.fixtures.users;
  }

  /**
   * Get all users of a specific role
   */
  getUsersByRole(role: string): TestUser[] {
    return this.usersByRole.get(role) || [];
  }

  /**
   * Get a ballot by state
   * @param state - Ballot state (draft, active, completed, cancelled)
   * @param index - Zero-based index among ballots with that state
   * @returns BallotFixture or throws if not found
   */
  getBallot(state: 'draft' | 'active' | 'completed' | 'cancelled', index: number = 0): BallotFixture {
    const ballots = FixtureManager.fixtures.ballots.filter((b) => b.state === state);
    if (index >= ballots.length) {
      throw new Error(`No ballot found with state '${state}' at index ${index}`);
    }
    return ballots[index];
  }

  /**
   * Get all ballots
   */
  getAllBallots(): BallotFixture[] {
    return FixtureManager.fixtures.ballots;
  }

  /**
   * Get all ballots by state
   */
  getBallotsByState(state: string): BallotFixture[] {
    return FixtureManager.fixtures.ballots.filter((b) => b.state === state);
  }

  /**
   * Load a named scenario (default, multi-ballot, etc.)
   * Currently returns all fixtures, scenarios can override later
   */
  async loadScenario(name: string): Promise<ScenarioData> {
    // For now, return default scenario (all fixtures)
    // Can be extended to load scenario-specific overrides
    if (name === 'default') {
      return {
        users: FixtureManager.fixtures.users,
        ballots: FixtureManager.fixtures.ballots,
        votes: FixtureManager.fixtures.votes || [],
      };
    }

    // Scenario not found
    throw new Error(`Scenario '${name}' not found`);
  }

  /**
   * Get fixtures for a specific scenario (alias for loadScenario)
   */
  async getScenario(name: string): Promise<ScenarioData> {
    return this.loadScenario(name);
  }

  /**
   * Validate all test users have unique emails
   * @returns Array of duplicate emails or empty if all unique
   */
  validateUniqueEmails(): string[] {
    const emailMap = new Map<string, number>();
    const duplicates: string[] = [];

    for (const user of FixtureManager.fixtures.users) {
      const count = emailMap.get(user.email) || 0;
      emailMap.set(user.email, count + 1);
      if (count > 0 && !duplicates.includes(user.email)) {
        duplicates.push(user.email);
      }
    }

    return duplicates;
  }
}

/**
 * Convenience export - singleton instance
 */
export const fixtureManager = new FixtureManager();
