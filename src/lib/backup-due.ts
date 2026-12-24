export const needsBackup = (items: number, last?: number) => items >= 10 && (!last || Date.now() - last > 30 * 86400000)
