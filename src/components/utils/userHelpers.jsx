/**
 * Get the display name for a user
 * Priority: display_name > email (skip full_name)
 */
export function getUserDisplayName(user) {
  if (!user) return 'غير معروف';
  return user.display_name || user.email || 'غير معروف';
}

/**
 * Get the SMS name for a user (short version for SMS messages)
 * Priority: sms_name > display_name > email
 * This saves SMS costs by using shorter names
 */
export function getUserSMSName(user) {
  if (!user) return 'غير معروف';
  return user.sms_name || user.display_name || user.full_name || user.email || 'غير معروف';
}

/**
 * Get user name with employee number if available
 */
export function getUserFullDisplayName(user) {
  if (!user) return 'غير معروف';
  const name = getUserDisplayName(user);
  if (user.employee_number) {
    return `${name} (${user.employee_number})`;
  }
  return name;
}