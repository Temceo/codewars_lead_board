import { jest } from '@jest/globals';
import {
  parseUserNames,
  normaliseUser,
  getAllLanguages,
  getRankingRows,
  buildResultsMessage,
} from './logic.js';
import { populateDropDown, populateTable } from './ui.js';
import { fetchUser, fetchUsers } from './api.js';

describe('parseUserNames', () => {
  test.each([
    ['a,b,c', ['a', 'b', 'c']],
    [' a , b ', ['a', 'b']],
    ['a,,b,', ['a', 'b']],
    ['a,a,b', ['a', 'b']],
    ['', []],
    [' , , ', []],
  ])('%j -> %j', (input, expected) => {
    expect(parseUserNames(input)).toEqual(expected);
  });
});

describe('normaliseUser', () => {
  test('maps a full API response', () => {
    const user = {
      username: 'bob',
      clan: 'Dev',
      ranks: {
        overall: { score: 100 },
        languages: { js: { score: 60 }, py: { score: 40 } },
      },
    };
    expect(normaliseUser(user)).toEqual({
      username: 'bob',
      clan: 'Dev',
      overallScore: 100,
      languages: [
        { language: 'js', score: 60 },
        { language: 'py', score: 40 },
      ],
    });
  });

  test('defaults when ranks and clan are missing', () => {
    expect(normaliseUser({ username: 'x' })).toEqual({
      username: 'x',
      clan: null,
      overallScore: 0,
      languages: [],
    });
  });

  test('defaults a language score to 0 when info is missing', () => {
    const result = normaliseUser({
      username: 'x',
      ranks: { languages: { js: null } },
    });
    expect(result.languages).toEqual([{ language: 'js', score: 0 }]);
  });
});

describe('getAllLanguages', () => {
  test('returns unique languages, sorted', () => {
    const users = [
      { languages: [{ language: 'py' }, { language: 'js' }] },
      { languages: [{ language: 'js' }, { language: 'c' }] },
    ];
    expect(getAllLanguages(users)).toEqual(['c', 'js', 'py']);
  });

  test('returns [] for no users', () => {
    expect(getAllLanguages([])).toEqual([]);
  });
});

describe('getRankingRows (basic cases)', () => {
  const users = [
    {
      username: 'a',
      clan: null,
      overallScore: 10,
      languages: [{ language: 'js', score: 0 }],
    },
    { username: 'b', clan: 'X', overallScore: 20, languages: [] },
  ];

  test('overall: includes everyone, sorted descending', () => {
    expect(getRankingRows(users, 'overall')).toEqual([
      ['b', 'X', 20],
      ['a', '-', 10],
    ]);
  });

  test('uses "-" when there is no clan', () => {
    expect(getRankingRows(users, 'overall')[1][1]).toBe('-');
  });

  test('a language score of 0 is still included', () => {
    expect(getRankingRows(users, 'js')).toEqual([['a', '-', 0]]);
  });
});

describe('buildResultsMessage', () => {
  const none = { invalidNames: [], unprocessedNames: [], failedNames: [] };

  test.each([
    [0, 'No users found.'],
    [1, '1 user found.'],
    [3, '3 users found.'],
  ])('count %i', (count, expected) => {
    expect(buildResultsMessage(count, none)).toBe(expected);
  });

  test('one invalid name', () => {
    const msg = buildResultsMessage(1, { ...none, invalidNames: ['bad'] });
    expect(msg).toContain('bad is an invalid username');
  });

  test('two invalid names', () => {
    const msg = buildResultsMessage(1, { ...none, invalidNames: ['a', 'b'] });
    expect(msg).toContain('a and b are invalid usernames');
  });

  test('three invalid names use commas and "and"', () => {
    const msg = buildResultsMessage(1, {
      ...none,
      invalidNames: ['a', 'b', 'c'],
    });
    expect(msg).toContain('a, b and c are invalid usernames');
  });

  test('unprocessed and failed names are reported', () => {
    const msg = buildResultsMessage(0, {
      invalidNames: [],
      unprocessedNames: [{ name: 'z', message: 'HTTP 429' }],
      failedNames: ['q'],
    });
    expect(msg).toContain('z: HTTP 429');
    expect(msg).toContain('Failed to fetch these names: q');
  });
});

describe('ui', () => {
  test('populateDropDown puts "overall" first', () => {
    const select = document.createElement('select');
    populateDropDown(select, ['js', 'py']);
    expect([...select.options].map((o) => o.value)).toEqual([
      'overall',
      'js',
      'py',
    ]);
  });

  test('populateTable replaces previous rows', () => {
    const tbody = document.createElement('tbody');
    populateTable(tbody, [
      ['a', '-', 1],
      ['b', '-', 2],
    ]);
    populateTable(tbody, [['c', '-', 3]]);
    expect(tbody.rows).toHaveLength(1);
  });
});

describe('getRankingRows (multi-user scenarios)', () => {
  const users = [
    {
      username: 'alice',
      clan: 'Dev',
      overallScore: 500,
      languages: [
        { language: 'javascript', score: 120 },
        { language: 'python', score: 380 },
      ],
    },
    {
      username: 'bob',
      clan: null,
      overallScore: 300,
      languages: [{ language: 'javascript', score: 250 }],
    },
    {
      username: 'carol',
      clan: 'Ops',
      overallScore: 900,
      languages: [{ language: 'python', score: 900 }],
    },
    {
      username: 'dave',
      clan: null,
      overallScore: 100,
      languages: [{ language: 'javascript', score: 0 }],
    },
  ];

  test('ranks users by language score, highest first', () => {
    const rows = getRankingRows(users, 'javascript');

    expect(rows.map(([username]) => username)).toEqual([
      'bob',
      'alice',
      'dave',
    ]);
  });

  test('rows contain username, clan and the language score', () => {
    const rows = getRankingRows(users, 'javascript');

    expect(rows).toEqual([
      ['bob', '-', 250],
      ['alice', 'Dev', 120],
      ['dave', '-', 0],
    ]);
  });

  test('excludes users who have no score in that language', () => {
    const names = getRankingRows(users, 'javascript').map(
      ([username]) => username
    );

    expect(names).not.toContain('carol');
  });

  test('includes users with a score of 0', () => {
    const names = getRankingRows(users, 'javascript').map(
      ([username]) => username
    );

    expect(names).toContain('dave');
  });

  test('ranking differs per language', () => {
    const names = getRankingRows(users, 'python').map(([username]) => username);

    expect(names).toEqual(['carol', 'alice']);
  });
});

const ok = (body) => ({ ok: true, json: async () => body });
const fail = (status) => ({ ok: false, status });

describe('fetchUser', () => {
  test('encodes the username in the URL', async () => {
    const mockFetch = jest.fn().mockResolvedValue(ok({}));
    await fetchUser('a b/c', mockFetch);
    expect(mockFetch).toHaveBeenCalledWith(
      'https://www.codewars.com/api/v1/users/a%20b%2Fc'
    );
  });

  test('returns parsed JSON on success', async () => {
    const mockFetch = jest.fn().mockResolvedValue(ok({ username: 'a' }));
    await expect(fetchUser('a', mockFetch)).resolves.toEqual({ username: 'a' });
  });

  test('throws an error carrying the HTTP status', async () => {
    const mockFetch = jest.fn().mockResolvedValue(fail(404));
    await expect(fetchUser('a', mockFetch)).rejects.toMatchObject({
      message: 'HTTP 404',
      status: 404,
    });
  });
});

describe('fetchUsers', () => {
  test('empty list makes no calls', async () => {
    const mockFetch = jest.fn();
    const result = await fetchUsers([], mockFetch);
    expect(mockFetch).not.toHaveBeenCalled();
    expect(result.fetchedUsers).toEqual([]);
  });

  test('sorts outcomes into the correct categories', async () => {
    const mockFetch = jest
      .fn()
      .mockResolvedValueOnce(ok({ username: 'good' }))
      .mockResolvedValueOnce(fail(404))
      .mockResolvedValueOnce(fail(500));

    const result = await fetchUsers(['good', 'missing', 'broken'], mockFetch);

    expect(result.fetchedUsers).toEqual([{ username: 'good' }]);
    expect(result.invalidNames).toEqual(['missing']);
    expect(result.failedNames).toEqual(['broken']);
  });

  test('network error (fetch rejects) goes to failedNames', async () => {
    const mockFetch = jest
      .fn()
      .mockRejectedValue(new TypeError('Failed to fetch'));
    const result = await fetchUsers(['a'], mockFetch);
    expect(result.failedNames).toEqual(['a']);
  });

  test('invalid JSON goes to failedNames', async () => {
    const mockFetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => {
        throw new SyntaxError('bad json');
      },
    });
    const result = await fetchUsers(['a'], mockFetch);
    expect(result.failedNames).toEqual(['a']);
  });
});
