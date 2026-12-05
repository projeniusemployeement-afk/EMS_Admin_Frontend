const CREATE_FIELDS = [
  "name",
  "role",
  "department",
  "designation",
  "joinedDate",
  "phone",
  "status",
  "permissions",
  "password"
];

export function buildAccountCreatePayload(form) {
  return Object.fromEntries(CREATE_FIELDS.filter(field => form[field] !== undefined).map(field => [field, form[field]]));
}
