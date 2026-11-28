import { describe, expect, it } from 'vitest'
import { classifyCopilotIntent } from '../services/gemini'
import { resolveReplyLocale } from './chatLocale'

describe('resolveReplyLocale', () => {
  it('follows the site language when the message has no letters', () => {
    expect(resolveReplyLocale('ar', '123 ?!')).toBe('ar')
  })

  it('follows the language the user actually writes in', () => {
    expect(resolveReplyLocale('en', 'وين أروح')).toBe('ar')
    expect(resolveReplyLocale('ar', 'where should I go')).toBe('en')
  })
})

describe('classifyCopilotIntent', () => {
  it('reads a destination in English and Arabic', () => {
    expect(classifyCopilotIntent('take me to Irbid')).toEqual({ action: 'navigate', destinationQuery: 'Irbid' })
    expect(classifyCopilotIntent('خذني إربد')).toEqual({ action: 'navigate', destinationQuery: 'إربد' })
  })

  it('separates fuel questions from route comparisons', () => {
    expect(classifyCopilotIntent('how much fuel is this')?.action).toBe('physics')
    expect(classifyCopilotIntent('which route is nicer')?.action).toBe('analysis')
  })

  it('returns nothing for small talk', () => {
    expect(classifyCopilotIntent('hello')).toBeNull()
  })
})
