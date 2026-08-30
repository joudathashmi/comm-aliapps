/**
 * Integration credential hooks for Outlook / Teams / SMS.
 * Real OAuth token exchange can be expanded here using env vars.
 */
export class IntegrationsService {
  outlookConfigured() {
    return Boolean(process.env.OUTLOOK_CLIENT_ID && process.env.OUTLOOK_CLIENT_SECRET);
  }

  teamsConfigured() {
    return Boolean(process.env.TEAMS_CLIENT_ID && process.env.TEAMS_CLIENT_SECRET);
  }

  smsConfigured() {
    return Boolean(process.env.SMS_PROVIDER_URL && process.env.SMS_PROVIDER_API_KEY);
  }

  status() {
    return {
      outlook: {
        configured: this.outlookConfigured(),
        redirectUri: process.env.OUTLOOK_REDIRECT_URI || null,
      },
      teams: {
        configured: this.teamsConfigured(),
      },
      sms: {
        configured: this.smsConfigured(),
        providerUrl: process.env.SMS_PROVIDER_URL || null,
      },
    };
  }
}
