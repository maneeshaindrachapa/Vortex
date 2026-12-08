import { test, expect } from '@playwright/test';
import { FixtureManager, TestUser, BallotFixture } from '../helpers/fixture-manager';

test.describe('Fixture Manager', () => {
  let fixtureManager: FixtureManager;

  test.beforeAll(() => {
    fixtureManager = new FixtureManager();
  });

  test('loads default scenario without errors', async () => {
    const scenario = await fixtureManager.loadScenario('default');

    expect(scenario).toBeDefined();
    expect(scenario.users).toBeDefined();
    expect(scenario.ballots).toBeDefined();
    expect(scenario.users.length).toBeGreaterThan(0);
    expect(scenario.ballots.length).toBeGreaterThan(0);
  });

  test('gets user by role and index', () => {
    const adminUser = fixtureManager.getUser('admin', 0);
    expect(adminUser).toBeDefined();
    expect(adminUser.role).toBe('admin');
    expect(adminUser.email).toContain('@example.test');

    const managerUser = fixtureManager.getUser('manager', 0);
    expect(managerUser).toBeDefined();
    expect(managerUser.role).toBe('manager');

    const employeeUser = fixtureManager.getUser('employee', 0);
    expect(employeeUser).toBeDefined();
    expect(employeeUser.role).toBe('employee');
  });

  test('gets user by role and specific index', () => {
    // Test accessing second manager
    const secondManager = fixtureManager.getUser('manager', 1);
    expect(secondManager).toBeDefined();
    expect(secondManager.role).toBe('manager');
    expect(secondManager.username).not.toBe(fixtureManager.getUser('manager', 0).username);
  });

  test('throws error for invalid role or index', () => {
    expect(() => {
      fixtureManager.getUser('admin', 999);
    }).toThrow();

    expect(() => {
      fixtureManager.getUser('invalid_role' as any, 0);
    }).toThrow();
  });

  test('gets ballot by state', () => {
    const activeBallot = fixtureManager.getBallot('active', 0);
    expect(activeBallot).toBeDefined();
    expect(activeBallot.state).toBe('active');
    expect(activeBallot.isOpen).toBe(true);

    const draftBallot = fixtureManager.getBallot('draft', 0);
    expect(draftBallot).toBeDefined();
    expect(draftBallot.state).toBe('draft');

    const completedBallot = fixtureManager.getBallot('completed', 0);
    expect(completedBallot).toBeDefined();
    expect(completedBallot.state).toBe('completed');
    expect(completedBallot.results).toBeDefined();
  });

  test('returns all users', () => {
    const allUsers = fixtureManager.getAllUsers();
    expect(allUsers.length).toBeGreaterThanOrEqual(10);

    const emails = allUsers.map((u) => u.email);
    const uniqueEmails = new Set(emails);
    expect(uniqueEmails.size).toBe(allUsers.length);
  });

  test('returns all ballots', () => {
    const allBallots = fixtureManager.getAllBallots();
    expect(allBallots.length).toBeGreaterThanOrEqual(5);

    const states = new Set(allBallots.map((b) => b.state));
    expect(states.has('active')).toBe(true);
    expect(states.has('draft')).toBe(true);
    expect(states.has('completed')).toBe(true);
  });

  test('validates all test users have unique emails', () => {
    const duplicates = fixtureManager.validateUniqueEmails();
    expect(duplicates.length).toBe(0);
  });

  test('gets users by specific role', () => {
    const adminUsers = fixtureManager.getUsersByRole('admin');
    expect(adminUsers.length).toBeGreaterThanOrEqual(2);
    expect(adminUsers.every((u) => u.role === 'admin')).toBe(true);

    const managerUsers = fixtureManager.getUsersByRole('manager');
    expect(managerUsers.length).toBeGreaterThanOrEqual(3);
    expect(managerUsers.every((u) => u.role === 'manager')).toBe(true);

    const employeeUsers = fixtureManager.getUsersByRole('employee');
    expect(employeeUsers.length).toBeGreaterThanOrEqual(5);
    expect(employeeUsers.every((u) => u.role === 'employee')).toBe(true);
  });

  test('gets ballots by specific state', () => {
    const activeBallots = fixtureManager.getBallotsByState('active');
    expect(activeBallots.length).toBeGreaterThan(0);
    expect(activeBallots.every((b) => b.state === 'active')).toBe(true);

    const draftBallots = fixtureManager.getBallotsByState('draft');
    expect(draftBallots.length).toBeGreaterThan(0);
    expect(draftBallots.every((b) => b.state === 'draft')).toBe(true);
  });

  test('ballots have valid structure', () => {
    const ballots = fixtureManager.getAllBallots();

    for (const ballot of ballots) {
      expect(ballot.id).toBeDefined();
      expect(ballot.title).toBeDefined();
      expect(ballot.organizationID).toBe(8);
      expect(ballot.options).toBeInstanceOf(Array);
      expect(ballot.options.length).toBeGreaterThanOrEqual(2);
      expect(ballot.state).toMatch(/active|draft|completed|cancelled/);
    }
  });

  test('users have valid structure', () => {
    const users = fixtureManager.getAllUsers();

    for (const user of users) {
      expect(user.id).toBeDefined();
      expect(user.username).toBeDefined();
      expect(user.password).toBeDefined();
      expect(user.email).toBeDefined();
      expect(user.email).toMatch(/@example\.test$/);
      expect(user.role).toMatch(/admin|manager|employee/);
      expect(typeof user.isActive).toBe('boolean');
    }
  });
});
