// Builds a short, fully computed "recent rounds" block for the AI prompts,
// so jokes can reference streaks/comebacks without inventing anything.
// deno-lint-ignore no-explicit-any
export async function buildHistoryBlock(sb: any, currentDeadline: string, userIds: string[], nameOf: (id: string) => string, count = 3): Promise<string> {
  try {
    const { data: rounds } = await sb
      .from('toto_rounds')
      .select('id, round_number')
      .lt('deadline', currentDeadline)
      .in('status', ['locked', 'finished'])
      .order('deadline', { ascending: false })
      .limit(count)
    if (!rounds?.length || !userIds.length) return ''
    const ids = rounds.map((r: { id: string }) => r.id)
    const [{ data: scores }, { data: bets }, { data: games }] = await Promise.all([
      sb.from('round_scores').select('round_id, user_id, hits, is_payer').in('round_id', ids).in('user_id', userIds),
      sb.from('user_bets').select('round_id, user_id, is_autofilled').in('round_id', ids).in('user_id', userIds),
      sb.from('games').select('round_id, result, is_cancelled').in('round_id', ids),
    ])
    const lines: string[] = []
    for (const r of rounds) {
      const total = (games ?? []).filter((g: { round_id: string; result: string | null; is_cancelled: boolean }) => g.round_id === r.id && g.result && !g.is_cancelled).length || 16
      const parts = userIds.map((uid) => {
        const s = (scores ?? []).find((x: { round_id: string; user_id: string }) => x.round_id === r.id && x.user_id === uid)
        const b = (bets ?? []).find((x: { round_id: string; user_id: string }) => x.round_id === r.id && x.user_id === uid)
        if (!s && !b) return `${nameOf(uid)}: לא השתתף`
        const tags = [s?.is_payer ? 'משלם' : '', b?.is_autofilled ? 'טוטומט' : ''].filter(Boolean).join(', ')
        return `${nameOf(uid)}: ${s ? `${s.hits}/${total}` : 'ללא ניקוד'}${tags ? ` (${tags})` : ''}`
      })
      lines.push(`מחזור ${r.round_number}: ${parts.join(' | ')}`)
    }
    return `היסטוריה מהמחזורים האחרונים (מהחדש לישן) — עובדות מחושבות ומדויקות:
${lines.join('\n')}
מותר להשתמש בהיסטוריה הזאת רק להשוואות ורצפים של משתתפים (למשל: משלם פעם שנייה ברציפות, חזר לשלוח בעצמו אחרי טוטומט, קפיצה מ-4 ל-12). אין להזכיר משחקים או קבוצות ממחזורים קודמים. השתמש בזה רק אם זה באמת מעניין, לא בכל הודעה.`
  } catch (e) {
    console.error('history block failed', e)
    return ''
  }
}
