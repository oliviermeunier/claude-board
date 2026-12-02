// Display settings read from the environment, for the page.
export default defineEventHandler(() => ({
  firstTabs: (process.env.BOARD_FIRST_TABS ?? '')
    .split(',')
    .map((tab) => tab.trim())
    .filter(Boolean),
}))
