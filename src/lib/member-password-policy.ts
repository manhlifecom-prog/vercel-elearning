export function shouldIssueMemberPassword(input: {
  existingMember: boolean;
  issuePassword?: boolean;
  source: string;
}) {
  return Boolean(input.issuePassword) || !input.existingMember || input.source !== "crm_auto";
}
