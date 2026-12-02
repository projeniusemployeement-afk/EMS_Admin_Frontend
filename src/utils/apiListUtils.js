export function readListPage(response) {
  return {
    items: Array.isArray(response?.data) ? response.data : [],
    pages: Number.isInteger(response?.pagination?.pages) && response.pagination.pages > 0 ? response.pagination.pages : 1
  };
}
