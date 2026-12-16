export const MAX_DESCRIPTION_LENGTH = 50;

// Returns the reasons a commit message breaks the project convention (empty when
// it is fine). Shared by the commit-msg hook and the pull request policy check.
export function validateCommitMessage({ticket, message}) {
  const text = message.replace(/\r\n/gu, '\n').replace(/\s+$/u, '');
  const prefix = `[${ticket}] `;
  const reasons = [];
  if (text.includes('\n'))
    reasons.push('must not have a message body or trailers.');
  const subject = text.split('\n')[0] ?? '';
  if (!subject.startsWith(prefix)) {
    reasons.push(
      `subject must start with ${prefix.trim()} (the branch ticket).`,
    );
    return reasons;
  }
  const description = subject.slice(prefix.length);
  if (description.startsWith('['))
    reasons.push('subject must have exactly one ticket prefix.');
  else if (/^[a-z]+(?:\([^)]*\))?!?:/u.test(description))
    reasons.push('subject must not use a Conventional Commit prefix.');
  else if (!/^[a-z]/u.test(description))
    reasons.push('description must start with a lowercase letter.');
  if (description.length > MAX_DESCRIPTION_LENGTH)
    reasons.push(
      `description must be at most ${MAX_DESCRIPTION_LENGTH} characters (the ticket prefix does not count).`,
    );
  return reasons;
}
