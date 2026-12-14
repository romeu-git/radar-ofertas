const BOT_USER_AGENT_PATTERNS = [
  /googlebot/i,
  /bingbot/i,
  /yandexbot/i,
  /duckduckbot/i,
  /baiduspider/i,
  /bytespider/i,
  /gptbot/i,
  /claudebot/i,
  /ahrefsbot/i,
  /semrushbot/i,
  /mj12bot/i,
  /facebookexternalhit/i,
  /facebot/i,
  /whatsapp/i,
  /telegrambot/i,
  /twitterbot/i,
  /slackbot/i,
  /discordbot/i,
  /linkedinbot/i,
  /pinterestbot/i,
  /applebot/i,
  /headlesschrome/i,
  /phantomjs/i,
  /selenium/i,
  /playwright/i,
  /puppeteer/i,
  /python-requests/i,
  /scrapy/i,
  /wget\//i,
  /curl\//i,
  /go-http-client/i,
];

/**
 * Identifica crawlers, bots de preview de links (WhatsApp/Telegram/Facebook) e scrapers automatizados
 * para evitar distorção das métricas de cliques e comissão estimada em /api/out/[productId].
 */
export function isAutomatedBotUserAgent(
  userAgent: string | null | undefined
): boolean {
  if (!userAgent) return false;
  const trimmed = userAgent.trim();
  if (!trimmed) return false;
  return BOT_USER_AGENT_PATTERNS.some((pattern) => pattern.test(trimmed));
}
