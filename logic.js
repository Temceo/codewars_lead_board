export function parseUserNames(input) {
  const names = input
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);
  return [...new Set(names)];
}

export function normaliseUser(user) {
  const languages = Object.entries(user.ranks?.languages ?? {}).map(
    ([language, info]) => ({ language, score: info?.score ?? 0 })
  );
  return {
    username: user.username,
    clan: user.clan ?? null,
    overallScore: user.ranks?.overall?.score ?? 0,
    languages,
  };
}

export function getAllLanguages(users) {
  const unique = new Set(
    users.flatMap((u) => u.languages.map((l) => l.language))
  );
  return [...unique].sort();
}

export function getRankingRows(users, option) {
  const rows = [];
  for (const user of users) {
    const score =
      option === 'overall'
        ? user.overallScore
        : user.languages.find((l) => l.language === option)?.score;

    if (score !== undefined) {
      rows.push([user.username, user.clan ?? '-', score]);
    }
  }
  return rows.sort((a, b) => b[2] - a[2]);
}

export function buildResultsMessage(userCount, details) {
  const { invalidNames, unprocessedNames, failedNames } = details;
  const messages = [];

  messages.push(
    userCount === 0
      ? 'No users found.'
      : userCount === 1
        ? '1 user found.'
        : `${userCount} users found.`
  );

  if (invalidNames.length === 1) {
    messages.push(`${invalidNames[0]} is an invalid username`);
  } else if (invalidNames.length > 1) {
    const last = invalidNames.at(-1);
    messages.push(
      `${invalidNames.slice(0, -1).join(', ')} and ${last} are invalid usernames`
    );
  }

  if (unprocessedNames.length > 0) {
    const list = unprocessedNames
      .map(({ name, message }) => `${name}: ${message}`)
      .join(', ');
    messages.push(`Could not process due to too many calls: ${list}`);
  }

  if (failedNames.length > 0) {
    messages.push(`Failed to fetch these names: ${failedNames.join(', ')}`);
  }

  return messages.join('\n');
}
