export async function fetchUser(userName, fetchFn = undefined) {
  const fetch$ = fetchFn || globalThis.fetch;
  const response = await fetch$(
    `https://www.codewars.com/api/v1/users/${encodeURIComponent(userName)}`
  );
  if (!response.ok) {
    const error = new Error(`HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

export async function fetchUsers(userNames, fetchFn = undefined) {
  const fetch$ = fetchFn || globalThis.fetch;
  const details = {
    fetchedUsers: [],
    invalidNames: [],
    failedNames: [],
    unprocessedNames: [],
  };

  for (const [index, name] of userNames.entries()) {
    try {
      details.fetchedUsers.push(await fetchUser(name, fetch$));
    } catch (error) {
      if (error.status === 429) {
        for (const remaining of userNames.slice(index)) {
          details.unprocessedNames.push({
            name: remaining,
            message: error.message,
          });
        }
        break;
      }
      (error.status === 404 ? details.invalidNames : details.failedNames).push(
        name
      );
    }
  }

  return details;
}
