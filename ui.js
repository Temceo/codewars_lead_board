export function populateDropDown(select, languages) {
  const makeOption = (value) => {
    const option = document.createElement('option');
    option.value = option.textContent = value;
    return option;
  };
  select.replaceChildren(makeOption('overall'), ...languages.map(makeOption));
}

export function populateTable(tableBody, rows) {
  tableBody.replaceChildren(
    ...rows.map((values) => {
      const tr = document.createElement('tr');
      tr.append(
        ...values.map((value) => {
          const td = document.createElement('td');
          td.textContent = value;
          return td;
        })
      );
      return tr;
    })
  );
}
