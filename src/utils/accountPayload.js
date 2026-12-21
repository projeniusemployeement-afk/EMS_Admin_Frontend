const CREATE_FIELDS = [
  "name",
  "role",
  "department",
  "designation",
  "joinedDate",
  "phone",
  "workLocation",
  "status",
  "permissions",
  "password"
];

export function buildAccountCreatePayload(form) {
  return Object.fromEntries(CREATE_FIELDS.filter(field => form[field] !== undefined).map(field => [field, form[field]]));
}
