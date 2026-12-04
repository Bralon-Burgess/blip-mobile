import React, { useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import * as SecureStore from 'expo-secure-store'
import { callBlipApi } from './src/api'
import {
  allScenarioIds,
  categoryLearningOrder,
  choices,
  conceptSummaries,
  isPremiumScenarioId,
  matchedTasks,
  pairedPremiumScenarioIds,
  scenarioConfigs,
  scenarioIds,
  scenarioLibrary,
  type ConceptScenarioConfig,
  type FreeScenarioId,
  type PremiumScenarioId,
  type ScenarioId,
} from './src/data/scenarios'

type Tab = 'Practice' | 'Learn' | 'Explore' | 'Profile'
type StudyOrder = 'X-G-Y' | 'Y-G-X'
type AdaptiveLevel = 'foundation' | 'stretch'
type LessonStage =
  | 'baseline'
  | 'brief'
  | 'plan'
  | 'choose'
  | 'explain'
  | 'feedback'
  | 'constraint'
  | 'revise'
  | 'checkpoint'
  | 'adaptive'
  | 'independent'
  | 'complete'

type AppUser = {
  id: string
  email: string
  username: string
  isPremium: boolean
}

type TopicSuggestion = {
  id: string
  category: string
  topic: string
  upvotes: number
  hasUpvoted?: boolean
}

type InteractionEvent = {
  type: string
  step: string
  at: string
  durationMs?: number
}

type StoredLessonDraft = {
  adaptiveLevel: AdaptiveLevel
  attemptId: string
  baselineAnswer: string
  checkpointAnswers: Record<string, string>
  choice: string
  choicesRevealed: boolean
  foundationChoice: string
  foundationFirstChoice: string
  independentAnswer: string
  interactionEvents: InteractionEvent[]
  plan: string
  reason: string
  revision: string
  savedAt: string
  scenarioId: ScenarioId
  stage: LessonStage
  startedAt: string
  stretchAnswer: string
  studyOrder: StudyOrder
}

function makeUuid() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
}

const safeKey = (raw: string) => raw.replace(/[^a-zA-Z0-9._-]/g, '_')
const draftKey = (userId: string, scenarioId: ScenarioId) =>
  safeKey(`blip-draft-${userId}-${scenarioId}`)

async function getStore(key: string) {
  try {
    return await SecureStore.getItemAsync(safeKey(key))
  } catch {
    return null
  }
}

async function setStore(key: string, value: string) {
  try {
    await SecureStore.setItemAsync(safeKey(key), value)
  } catch {
    // Ignore storage quota issues on device
  }
}

async function removeStore(key: string) {
  try {
    await SecureStore.deleteItemAsync(safeKey(key))
  } catch {
    // Ignore
  }
}

async function latestDraftFor(userId: string): Promise<StoredLessonDraft | null> {
  let latest: StoredLessonDraft | null = null
  for (const scenarioId of allScenarioIds) {
    const raw = await getStore(draftKey(userId, scenarioId))
    if (!raw) continue
    try {
      const parsed = JSON.parse(raw) as StoredLessonDraft
      if (parsed.scenarioId !== scenarioId || parsed.stage === 'complete' || !parsed.savedAt) {
        continue
      }
      if (!latest || Date.parse(parsed.savedAt) > Date.parse(latest.savedAt)) {
        latest = parsed
      }
    } catch {
      await removeStore(draftKey(userId, scenarioId))
    }
  }
  return latest
}

function MicrochipMascot({ compact = false }: { compact?: boolean }) {
  const scale = compact ? 0.72 : 1
  return (
    <View style={[styles.mascotWrap, { transform: [{ scale }] }]}>
      {/* Top pins */}
      <View style={styles.pinsRow}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={styles.pinVertical} />
        ))}
      </View>
      <View style={styles.chipMiddleRow}>
        {/* Left pins */}
        <View style={styles.pinsCol}>
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={styles.pinHorizontal} />
          ))}
        </View>
        {/* Chip body */}
        <View style={styles.chipBody}>
          <View style={styles.chipDie}>
            <View style={styles.chipVisor}>
              <View style={styles.chipEyesRow}>
                <View style={styles.chipEyeGlow} />
                <View style={styles.chipEyeGlow} />
              </View>
              <View style={styles.chipSmile} />
            </View>
          </View>
          <Text style={styles.chipSpark}>✦</Text>
        </View>
        {/* Right pins */}
        <View style={styles.pinsCol}>
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={styles.pinHorizontal} />
          ))}
        </View>
      </View>
      {/* Bottom pins */}
      <View style={styles.pinsRow}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={styles.pinVertical} />
        ))}
      </View>
    </View>
  )
}

function HintDrawer({ hints }: { hints: string[] }) {
  const [open, setOpen] = useState(false)
  return (
    <View style={styles.hintDrawer}>
      <Pressable onPress={() => setOpen((v) => !v)} style={styles.hintHeader}>
        <Text style={styles.hintHeaderText}>✦ Need a nudge?</Text>
        <Text style={styles.hintChevron}>{open ? '▾' : '▸'}</Text>
      </Pressable>
      {open && (
        <View style={styles.hintBody}>
          <Text style={styles.hintTitle}>Try thinking about:</Text>
          {hints.map((h) => (
            <Text key={h} style={styles.hintItem}>
              • {h}
            </Text>
          ))}
        </View>
      )}
    </View>
  )
}

function SystemMap({
  active = 'database',
  stressed = false,
}: {
  active?: 'database' | 'cache' | 'replica' | 'queue'
  stressed?: boolean
}) {
  const middleLabel = active === 'cache' ? 'Cache' : active === 'replica' ? 'Replica' : 'Queue'
  return (
    <View style={styles.systemMap}>
      <View style={styles.mapNode}>
        <Text style={styles.mapNodeIcon}>👤</Text>
        <Text style={styles.mapNodeText}>Client</Text>
      </View>
      <Text style={styles.mapDots}>•••</Text>
      <View style={styles.mapNode}>
        <Text style={styles.mapNodeIcon}>⚙️</Text>
        <Text style={styles.mapNodeText}>API</Text>
      </View>
      <Text style={styles.mapDots}>•••</Text>
      {active !== 'database' && (
        <>
          <View style={[styles.mapNode, styles.mapNodeActive]}>
            <Text style={styles.mapNodeIcon}>
              {active === 'cache' ? '⚡' : active === 'replica' ? '🗄️' : '📥'}
            </Text>
            <Text style={[styles.mapNodeText, { color: '#d2b9ff' }]}>{middleLabel}</Text>
          </View>
          <Text style={styles.mapDots}>•••</Text>
        </>
      )}
      <View style={[styles.mapNode, stressed && styles.mapNodeHot]}>
        {stressed && (
          <View style={styles.hotBadge}>
            <Text style={styles.hotBadgeText}>92%</Text>
          </View>
        )}
        <Text style={styles.mapNodeIcon}>🛢️</Text>
        <Text style={[styles.mapNodeText, stressed && { color: '#ff9dad' }]}>Catalog DB</Text>
      </View>
    </View>
  )
}

function TwoPathRequestDiagram() {
  return (
    <View style={styles.twoPathCard}>
      <Text style={styles.overline}>TWO REQUESTS, TWO FRESHNESS RULES</Text>
      <Text style={styles.twoPathHeading}>Keep browsing fast. Keep checkout authoritative.</Text>

      <View style={[styles.laneBox, styles.laneBrowse]}>
        <Text style={styles.laneTitlePurple}>🔍 BROWSING · High-volume reads continue</Text>
        <View style={styles.laneFlowRow}>
          <View style={styles.lanePill}>
            <Text style={styles.lanePillText}>Product page</Text>
          </View>
          <Text style={styles.laneArrow}>→</Text>
          <View style={[styles.lanePill, styles.lanePillCache]}>
            <Text style={[styles.lanePillText, { color: '#d2b9ff' }]}>Cache</Text>
          </View>
          <Text style={styles.laneArrow}>→</Text>
          <View style={styles.lanePill}>
            <Text style={styles.lanePillText}>Catalog DB</Text>
          </View>
        </View>
        <Text style={styles.laneNote}>
          A briefly stale display is acceptable; cache misses continue to the database.
        </Text>
      </View>

      <View style={[styles.laneBox, styles.laneCheckout]}>
        <Text style={styles.laneTitleMint}>🛡️ CHECKOUT · Transactional price check</Text>
        <View style={styles.laneFlowRow}>
          <View style={styles.lanePill}>
            <Text style={styles.lanePillText}>Checkout</Text>
          </View>
          <Text style={styles.laneArrow}>→</Text>
          <View style={[styles.lanePill, styles.lanePillSource]}>
            <Text style={[styles.lanePillText, { color: '#a6efcd' }]}>Authoritative DB</Text>
          </View>
        </View>
        <Text style={styles.laneNote}>
          Immediately before charging, checkout reads the current source-of-truth price.
        </Text>
      </View>
    </View>
  )
}

function PageHeading({
  eyebrow,
  title,
  streak,
}: {
  eyebrow: string
  title: string
  streak: number
}) {
  return (
    <View style={styles.pageHeading}>
      <View>
        <View style={styles.brandLine}>
          <View style={styles.brandMark}>
            <Text style={styles.brandMarkText}>B</Text>
          </View>
          <Text style={styles.brandName}>Blip</Text>
          <Text style={styles.brandDot}>•</Text>
          <Text style={styles.brandEyebrow}>{eyebrow}</Text>
        </View>
        <Text style={styles.pageTitle}>{title}</Text>
      </View>
      <View style={styles.streakPill}>
        <Text style={styles.streakText}>🔥 {streak}</Text>
      </View>
    </View>
  )
}

function LessonFlow({
  scenarioId,
  condition,
  isRetryAttempt,
  sessionMode,
  restoreDraft,
  userId,
  onComplete,
  onBaselineExit,
  onExit,
  onContinueAdvanced,
}: {
  scenarioId: ScenarioId
  condition: 'guided-feedback' | 'practice-only'
  isRetryAttempt: boolean
  sessionMode: 'immediate' | 'delayed'
  restoreDraft: boolean
  userId: string
  onComplete: (
    scenarioId: ScenarioId,
    attempt: {
      attemptId: string
      contentVersion: string
      startedAt: string
      studyOrder: string
      responses: Record<string, string | number | null>
      interactionEvents: InteractionEvent[]
    },
  ) => Promise<{ success: true } | { success: false; error: string }>
  onBaselineExit: () => void
  onExit: () => void
  onContinueAdvanced?: () => void
}) {
  const isCache = scenarioId === 'cache'
  const config: ConceptScenarioConfig | null = isCache
    ? null
    : scenarioConfigs[scenarioId as Exclude<ScenarioId, 'cache'>]

  const [studyOrder, setStudyOrder] = useState<StudyOrder>(() =>
    Math.random() < 0.5 ? 'X-G-Y' : 'Y-G-X',
  )
  const [stage, setStage] = useState<LessonStage>('baseline')
  const [baselineAnswer, setBaselineAnswer] = useState('')
  const [plan, setPlan] = useState('')
  const [choicesRevealed, setChoicesRevealed] = useState(false)
  const [choice, setChoice] = useState('')
  const [reason, setReason] = useState('')
  const [revision, setRevision] = useState('')
  const [checkpointAnswers, setCheckpointAnswers] = useState<Record<string, string>>({})
  const [adaptiveLevel, setAdaptiveLevel] = useState<AdaptiveLevel>('foundation')
  const [foundationChoice, setFoundationChoice] = useState('')
  const [foundationFirstChoice, setFoundationFirstChoice] = useState('')
  const [stretchAnswer, setStretchAnswer] = useState('')
  const [independentAnswer, setIndependentAnswer] = useState('')
  const [startedAt, setStartedAt] = useState(() => new Date().toISOString())
  const [completedAt, setCompletedAt] = useState('')
  const [attemptId, setAttemptId] = useState(() => makeUuid())
  const [draftReady, setDraftReady] = useState(false)
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'failed'>('idle')
  const [expandedRecord, setExpandedRecord] = useState<Record<string, boolean>>({})

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null)
  const interactionEvents = useRef<InteractionEvent[]>([])
  const stepStartedAt = useRef(Date.now())
  const finalEventRecorded = useRef(false)

  const baselineForm = studyOrder === 'X-G-Y' ? 'X' : 'Y'
  const transferForm = studyOrder === 'X-G-Y' ? 'Y' : 'X'

  useEffect(() => {
    let active = true
    ;(async () => {
      if (restoreDraft) {
        const raw = await getStore(draftKey(userId, scenarioId))
        if (raw && active) {
          try {
            const d = JSON.parse(raw) as StoredLessonDraft
            if (d.scenarioId === scenarioId && d.stage !== 'complete') {
              setAttemptId(d.attemptId)
              setStage(d.stage)
              setBaselineAnswer(d.baselineAnswer)
              setPlan(d.plan)
              setChoicesRevealed(d.choicesRevealed ?? false)
              setChoice(d.choice)
              setReason(d.reason)
              setRevision(d.revision)
              setCheckpointAnswers(d.checkpointAnswers ?? {})
              setAdaptiveLevel(d.adaptiveLevel ?? 'foundation')
              setFoundationChoice(d.foundationChoice ?? '')
              setFoundationFirstChoice(d.foundationFirstChoice ?? '')
              setStretchAnswer(d.stretchAnswer ?? '')
              setIndependentAnswer(d.independentAnswer)
              setStartedAt(d.startedAt)
              if (d.studyOrder) setStudyOrder(d.studyOrder)
              interactionEvents.current = d.interactionEvents ?? []
              stepStartedAt.current = Date.now()
            }
          } catch {
            await removeStore(draftKey(userId, scenarioId))
          }
        }
      }
      if (active) setDraftReady(true)
    })()
    return () => {
      active = false
    }
  }, [restoreDraft, scenarioId, userId])

  useEffect(() => {
    if (!draftReady) return
    if (stage === 'complete') {
      void removeStore(draftKey(userId, scenarioId))
      return
    }
    const draft: StoredLessonDraft = {
      adaptiveLevel,
      attemptId,
      baselineAnswer,
      checkpointAnswers,
      choice,
      choicesRevealed,
      foundationChoice,
      foundationFirstChoice,
      independentAnswer,
      interactionEvents: interactionEvents.current,
      plan,
      reason,
      revision,
      savedAt: new Date().toISOString(),
      scenarioId,
      stage,
      startedAt,
      stretchAnswer,
      studyOrder,
    }
    void setStore(draftKey(userId, scenarioId), JSON.stringify(draft))
  }, [
    adaptiveLevel,
    attemptId,
    baselineAnswer,
    checkpointAnswers,
    choice,
    choicesRevealed,
    draftReady,
    foundationChoice,
    foundationFirstChoice,
    independentAnswer,
    plan,
    reason,
    revision,
    scenarioId,
    stage,
    startedAt,
    stretchAnswer,
    studyOrder,
    userId,
  ])

  const moveTo = (next: LessonStage) => {
    const now = Date.now()
    interactionEvents.current.push(
      {
        type: 'step_exited',
        step: stage,
        at: new Date(now).toISOString(),
        durationMs: now - stepStartedAt.current,
      },
      { type: 'step_entered', step: next, at: new Date(now).toISOString() },
    )
    stepStartedAt.current = now
    setStage(next)
    scrollRef.current?.scrollTo({ y: 0, animated: true })
  }

  const exitBaseline = () => {
    if (!baselineAnswer.trim()) {
      void removeStore(draftKey(userId, scenarioId))
    }
    onBaselineExit()
  }

  const replay = () => {
    setStudyOrder(Math.random() < 0.5 ? 'X-G-Y' : 'Y-G-X')
    setBaselineAnswer('')
    setPlan('')
    setChoicesRevealed(false)
    setChoice('')
    setReason('')
    setRevision('')
    setCheckpointAnswers({})
    setAdaptiveLevel('foundation')
    setFoundationChoice('')
    setFoundationFirstChoice('')
    setStretchAnswer('')
    setIndependentAnswer('')
    setStartedAt(new Date().toISOString())
    setCompletedAt('')
    setAttemptId(makeUuid())
    setSaveStatus('idle')
    interactionEvents.current = []
    finalEventRecorded.current = false
    stepStartedAt.current = Date.now()
    setStage('baseline')
    scrollRef.current?.scrollTo({ y: 0, animated: true })
  }

  const checkpointQuestions = isCache
    ? [
        {
          id: 'browsing',
          prompt: 'Which action can safely show a price that is a few seconds old?',
          options: [
            { id: 'browse-cache', label: 'Viewing the product page' },
            { id: 'checkout-cache', label: 'Charging the customer' },
            { id: 'write-cache', label: 'Publishing a new sale price' },
          ],
          correct: 'browse-cache',
        },
        {
          id: 'checkout',
          prompt: 'What should checkout do immediately before it charges the customer?',
          options: [
            { id: 'cache-only', label: 'Trust the cached price' },
            { id: 'source-of-truth', label: 'Read the current price from the source of truth' },
            { id: 'queue-read', label: 'Queue the price lookup' },
          ],
          correct: 'source-of-truth',
        },
      ]
    : config!.checkpoint

  const checkpointScore = checkpointQuestions.reduce(
    (sum, q) => sum + Number(checkpointAnswers[q.id] === q.correct),
    0,
  )

  const optionList = isCache ? choices : config!.options
  const selectedOption = optionList.find((o) => o.id === choice)
  const isCorrect = isCache ? choice === 'cache' : choice === config!.correctChoice
  const contentVersion = isCache ? 'cache-freshness-adaptive-v1' : `${scenarioId}-adaptive-v1`
  const effectiveOrder = isCache ? studyOrder : 'baseline-guided-transfer'

  const completeChallenge = async () => {
    if (saveStatus === 'saving') return
    setSaveStatus('saving')
    const now = Date.now()
    if (!finalEventRecorded.current) {
      interactionEvents.current.push({
        type: 'step_exited',
        step: 'independent',
        at: new Date(now).toISOString(),
        durationMs: now - stepStartedAt.current,
      })
      finalEventRecorded.current = true
    }
    const finishedAt = new Date(now).toISOString()
    setCompletedAt(finishedAt)

    const result = await onComplete(scenarioId, {
      attemptId,
      contentVersion,
      startedAt,
      studyOrder: effectiveOrder,
      responses: {
        adaptiveAnswer: adaptiveLevel === 'foundation' ? foundationChoice : stretchAnswer,
        adaptiveLevel,
        baselineAnswer,
        checkpointScore,
        independentAnswer,
        initialChoice: choice,
        initialReason: reason,
        planBeforeChoices: plan,
        revisedReasoning: revision,
      },
      interactionEvents: interactionEvents.current,
    })

    if (!result.success) {
      setSaveStatus('failed')
      return
    }

    await removeStore(draftKey(userId, scenarioId))
    setSaveStatus('idle')
    setStage('complete')
    scrollRef.current?.scrollTo({ y: 0, animated: true })
  }

  const shareDecisionRecord = async (format: 'json' | 'text') => {
    const conceptTitle = isCache ? 'Caching & freshness' : config!.concept
    if (format === 'text') {
      const text = [
        `Blip decision record — ${conceptTitle}`,
        `Adaptive path: ${adaptiveLevel} (${checkpointScore}/${checkpointQuestions.length})`,
        `Initial choice: ${selectedOption?.title ?? choice}`,
        `Plan before choices: ${plan}`,
        `Initial reason: ${reason}`,
        `Revised reasoning: ${revision}`,
        `Independent challenge: ${independentAnswer}`,
      ].join('\n\n')
      await Share.share({ message: text, title: `Blip Decision Record — ${conceptTitle}` })
      return
    }
    const jsonPayload = JSON.stringify(
      {
        schemaVersion: 3,
        attemptId,
        contentVersion,
        scenarioId,
        concept: conceptTitle,
        studyOrder: effectiveOrder,
        startedAt,
        completedAt,
        baselineAnswer,
        planBeforeChoices: plan,
        initialChoice: choice,
        initialReason: reason,
        revisedReasoning: revision,
        checkpointAnswers,
        checkpointScore,
        adaptiveLevel,
        adaptiveAnswer: adaptiveLevel === 'foundation' ? foundationChoice : stretchAnswer,
        independentAnswer,
      },
      null,
      2,
    )
    await Share.share({ message: jsonPayload, title: `${scenarioId}-reasoning.json` })
  }

  const stepMeta: Record<LessonStage, { num: number; label: string; back?: () => void }> = {
    baseline: { num: 0, label: 'BASELINE', back: exitBaseline },
    brief: { num: 1, label: '1/6', back: () => moveTo('baseline') },
    plan: { num: 2, label: '2/6', back: () => moveTo('brief') },
    choose: { num: 2, label: '2/6 · CHOOSE', back: () => moveTo('plan') },
    explain: { num: 3, label: '3/6 · EXPLAIN', back: () => moveTo('choose') },
    feedback: { num: 3, label: '3/6 · RESULT', back: () => moveTo('explain') },
    constraint: { num: 4, label: '4/6', back: () => moveTo('feedback') },
    revise: { num: 5, label: '5/6', back: () => moveTo('constraint') },
    checkpoint: { num: 5, label: 'CHECKPOINT', back: () => moveTo('revise') },
    adaptive: { num: 5, label: 'ADAPTED', back: () => moveTo('checkpoint') },
    independent: { num: 6, label: '6/6' },
    complete: { num: 6, label: 'DONE' },
  }

  const currentMeta = stepMeta[stage]

  if (stage === 'complete') {
    const conceptLabel = isCache ? 'CACHING & FRESHNESS' : config!.concept.toUpperCase()
    const sections = [
      { key: 'baseline', label: 'Baseline design', body: baselineAnswer },
      { key: 'plan', label: 'Plan before choices', body: plan },
      { key: 'reason', label: 'Initial reasoning', body: reason },
      { key: 'revision', label: 'Revised reasoning', body: revision },
      {
        key: 'adaptive',
        label: 'Adaptive response',
        body:
          adaptiveLevel === 'foundation'
            ? isCache
              ? 'Cache serves reusable copies while the database remains authoritative.'
              : config!.foundation.feedback
            : stretchAnswer,
      },
      { key: 'independent', label: 'Independent challenge', body: independentAnswer },
    ]

    return (
      <ScrollView ref={scrollRef} contentContainerStyle={styles.completionContainer}>
        <View style={styles.completionMark}>
          <Text style={styles.completionCheck}>✓</Text>
        </View>
        <Text style={[styles.overline, styles.centeredText]}>SCENARIO COMPLETE</Text>
        <Text style={[styles.flowTitle, styles.centeredText]}>
          {isCache ? 'You adapted the system.' : 'You strengthened the design.'}
        </Text>
        <Text style={[styles.flowSubtitle, styles.centeredText]}>
          The goal isn’t one perfect diagram—it’s reasoning clearly when constraints change.
        </Text>

        <View style={styles.summaryCard}>
          <View style={styles.summaryTop}>
            <Text style={styles.summaryTopLabel}>{conceptLabel}</Text>
            <Text style={styles.summaryXp}>+40 XP</Text>
          </View>
          {isRetryAttempt && (
            <View style={styles.badgeBanner}>
              <Text style={styles.badgeBannerText}>↻ Retention Check Complete</Text>
            </View>
          )}
          <View style={styles.badgeBanner}>
            <Text style={styles.badgeBannerText}>
              🛡️ {config?.isPremium ? 'Completed in Blip Pro' : 'Saved to account'}
            </Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryRowKey}>Adaptive path</Text>
            <Text style={styles.summaryRowVal}>
              {adaptiveLevel === 'stretch' ? 'Stretch' : 'Foundation'} · {checkpointScore}/
              {checkpointQuestions.length}
            </Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryRowKey}>Initial choice</Text>
            <Text style={styles.summaryRowVal}>{selectedOption?.title ?? choice}</Text>
          </View>
          {sections.map((sec) => {
            const isOpen = Boolean(expandedRecord[sec.key])
            return (
              <View key={sec.key} style={styles.accordionItem}>
                <Pressable
                  onPress={() =>
                    setExpandedRecord((prev) => ({ ...prev, [sec.key]: !prev[sec.key] }))
                  }
                  style={styles.accordionHeader}
                >
                  <Text style={styles.accordionTitle}>{sec.label}</Text>
                  <Text style={styles.accordionChevron}>{isOpen ? '▾' : '▸'}</Text>
                </Pressable>
                {isOpen && <Text style={styles.accordionBody}>{sec.body}</Text>}
              </View>
            )
          })}
        </View>

        <View style={styles.exportCard}>
          <Text style={styles.cardHeadingSmall}>Take your reasoning with you</Text>
          <Text style={styles.cardBodySmall}>
            Share or save an anonymous JSON or text record of your responses and adaptive path.
          </Text>
          <View style={styles.exportRow}>
            <Pressable
              onPress={() => void shareDecisionRecord('json')}
              style={[styles.secondaryBtn, { flex: 1 }]}
            >
              <Text style={styles.btnText}>Export JSON</Text>
            </Pressable>
            <Pressable
              onPress={() => void shareDecisionRecord('text')}
              style={[styles.secondaryBtn, { flex: 1 }]}
            >
              <Text style={styles.btnText}>Share Summary</Text>
            </Pressable>
          </View>
        </View>

        {!config?.isPremium && onContinueAdvanced && (
          <View style={styles.advancedNextCard}>
            <View style={styles.proPill}>
              <Text style={styles.proPillText}>PRO</Text>
            </View>
            <Text style={styles.overline}>KEEP YOUR MOMENTUM</Text>
            <Text style={styles.cardHeadingSmall}>
              {isCache
                ? 'Take caching into production'
                : `Apply ${config!.concept.toLowerCase()} under production pressure`}
            </Text>
            <Text style={styles.cardBodySmall}>
              The matched Blip Pro lab adds operational limits, failure signals, and rollback.
            </Text>
            <Pressable onPress={onContinueAdvanced} style={styles.primaryBtn}>
              <Text style={styles.btnText}>Continue to advanced practice →</Text>
            </Pressable>
          </View>
        )}

        <Pressable onPress={onExit} style={styles.primaryBtn}>
          <Text style={styles.btnText}>Back to practice lab →</Text>
        </Pressable>
        <Pressable onPress={replay} style={styles.ghostBtn}>
          <Text style={styles.ghostBtnText}>↻ Replay scenario</Text>
        </Pressable>
      </ScrollView>
    )
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1 }}
    >
      <View style={styles.flowHeader}>
        {currentMeta.back ? (
          <Pressable onPress={currentMeta.back} style={styles.iconBtn}>
            <Text style={styles.iconBtnText}>←</Text>
          </Pressable>
        ) : (
          <View style={[styles.iconBtn, { opacity: 0.45 }]}>
            <Text style={styles.iconBtnText}>🔒</Text>
          </View>
        )}
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${(currentMeta.num / 6) * 100}%` }]} />
        </View>
        <Text style={styles.stepCount}>{currentMeta.label}</Text>
      </View>

      <ScrollView ref={scrollRef} contentContainerStyle={styles.flowScroll}>
        {stage === 'baseline' && (() => {
          const task = isCache ? matchedTasks[baselineForm] : config!.baseline
          return (
            <>
              {sessionMode === 'delayed' && (
                <View style={styles.sessionBanner}>
                  <Text style={styles.sessionBannerTitle}>⏱️ Delayed retention check</Text>
                  <Text style={styles.sessionBannerText}>
                    Try this scenario again from memory before reviewing earlier reasoning.
                  </Text>
                </View>
              )}
              <Text style={styles.overline}>QUICK START · NO HINTS</Text>
              <Text style={styles.flowTitle}>{task.title}</Text>
              <Text style={styles.flowSubtitle}>{task.scenario}</Text>
              {!isCache && (
                <View style={styles.metricGrid}>
                  {task.metrics.map(([val, lbl], idx) => (
                    <View key={lbl} style={[styles.metricBox, idx === 2 && styles.metricDanger]}>
                      <Text style={[styles.metricVal, idx === 2 && { color: '#ff8195' }]}>
                        {val}
                      </Text>
                      <Text style={styles.metricLbl}>{lbl}</Text>
                    </View>
                  ))}
                </View>
              )}
              <View style={styles.taskCard}>
                <Text style={styles.taskCardTitle}>🎯 Sketch your first approach</Text>
                <Text style={styles.taskCardBody}>
                  {task.task} Name the main component you would add and one trade-off it creates.
                </Text>
              </View>
              <Text style={styles.fieldLabel}>HOW WOULD YOU DESIGN IT?</Text>
              <TextInput
                maxLength={800}
                multiline
                onChangeText={setBaselineAnswer}
                placeholder="I would add… Requests would flow through… The trade-off is…"
                placeholderTextColor="#716b7c"
                style={[styles.textArea, styles.textAreaTall]}
                value={baselineAnswer}
              />
              <Text style={styles.charCount}>{baselineAnswer.length}/800</Text>
              <Text style={styles.privacyNote}>
                🛡️ Your answer is captured before the guided scenario begins.
              </Text>
              <Pressable
                disabled={baselineAnswer.trim().length < 30}
                onPress={() => moveTo('brief')}
                style={[
                  styles.primaryBtn,
                  baselineAnswer.trim().length < 30 && styles.btnDisabled,
                ]}
              >
                <Text style={styles.btnText}>Submit initial design →</Text>
              </Pressable>
            </>
          )
        })()}

        {stage === 'brief' && (
          <>
            <Text style={styles.overline}>
              {isCache ? '1 · INCIDENT BRIEF' : `1 · ${config!.concept.toUpperCase()}`}
            </Text>
            <Text style={styles.flowTitle}>
              {isCache ? 'The weekend sale is live.' : config!.title}
            </Text>
            <Text style={styles.flowSubtitle}>
              {isCache
                ? 'NovaCart’s headphone pages fetch the same name, image, and price from the primary database on every visit. Sale traffic doubled in ten minutes, and pages are getting slower.'
                : config!.scenario}
            </Text>
            <View style={styles.metricGrid}>
              {(isCache
                ? [
                    ['10K', 'reads / min'],
                    ['3', 'updates / day'],
                    ['92%', 'DB load'],
                  ]
                : config!.metrics
              ).map(([val, lbl], idx) => (
                <View key={lbl} style={[styles.metricBox, idx === 2 && styles.metricDanger]}>
                  <Text style={[styles.metricVal, idx === 2 && { color: '#ff8195' }]}>{val}</Text>
                  <Text style={styles.metricLbl}>{lbl}</Text>
                </View>
              ))}
            </View>
            {isCache && <SystemMap stressed />}
            <View style={styles.taskCard}>
              <Text style={styles.taskCardTitle}>🎯 Your goal</Text>
              <Text style={styles.taskCardBody}>
                {isCache
                  ? 'Speed up product-page reads and lower database load. Keep the current product API and leave the database as the source of truth.'
                  : config!.task}
              </Text>
            </View>
            <View style={styles.coachNote}>
              <MicrochipMascot compact />
              <View style={{ flex: 1 }}>
                <Text style={styles.coachTitle}>
                  {isCache ? 'Think in trade-offs.' : 'Start with the request path.'}
                </Text>
                <Text style={styles.coachBody}>
                  {isCache
                    ? 'There may be several workable choices. You’ll see exactly what yours changes.'
                    : 'Commit to your own idea before comparing components.'}
                </Text>
              </View>
            </View>
            <Pressable onPress={() => moveTo('plan')} style={styles.primaryBtn}>
              <Text style={styles.btnText}>
                {isCache ? 'Choose a component →' : 'Make a plan →'}
              </Text>
            </Pressable>
          </>
        )}

        {stage === 'plan' && (
          <>
            <Text style={styles.overline}>2 · PLAN BEFORE CHOICES</Text>
            <Text style={styles.flowTitle}>
              {isCache ? 'How would you reduce the reads?' : 'What would you change first?'}
            </Text>
            <Text style={styles.flowSubtitle}>
              Write the first architecture change you would make. The component options stay hidden
              until you commit.
            </Text>
            <View style={styles.recallCard}>
              <Text style={styles.recallTop}>🔒 CHOICES HIDDEN</Text>
              <Text style={styles.fieldLabel}>YOUR PLAN</Text>
              <TextInput
                maxLength={420}
                multiline
                onChangeText={setPlan}
                placeholder={
                  isCache
                    ? 'I would route product-page reads through…'
                    : 'I would add… Requests would flow through…'
                }
                placeholderTextColor="#716b7c"
                style={styles.textArea}
                value={plan}
              />
              <Text style={styles.charCount}>{plan.length}/420</Text>
              <Text style={styles.recallFoot}>We’ll save this before showing the options.</Text>
            </View>
            <HintDrawer
              hints={
                isCache
                  ? [
                      'Which request is repeated most often?',
                      'Which component can answer without recomputing the same read?',
                    ]
                  : [
                      'Name the bottleneck before naming a component.',
                      'Trace one request from the client to its final destination.',
                    ]
              }
            />
            <Pressable
              disabled={plan.trim().length < 20}
              onPress={() => {
                setChoicesRevealed(true)
                moveTo('choose')
              }}
              style={[styles.primaryBtn, plan.trim().length < 20 && styles.btnDisabled]}
            >
              <Text style={styles.btnText}>Lock plan & reveal choices →</Text>
            </Pressable>
          </>
        )}

        {stage === 'choose' && (
          <>
            <Text style={styles.overline}>2 · SELECT A COMPONENT</Text>
            <Text style={styles.flowTitle}>
              {isCache ? 'Which option matches your plan?' : 'Which option best matches your goal?'}
            </Text>
            <Text style={styles.flowSubtitle}>
              Select the component closest to the approach you already wrote.
            </Text>
            <View style={styles.lockedPlan}>
              <Text style={styles.lockedPlanLabel}>✓ PLAN LOCKED BEFORE OPTIONS</Text>
              <Text style={styles.lockedPlanText}>{plan}</Text>
            </View>
            <View style={{ gap: 10 }}>
              {optionList.map((item) => {
                const selected = choice === item.id
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => setChoice(item.id)}
                    style={[styles.choiceCard, selected && styles.choiceCardSelected]}
                  >
                    <View style={styles.choiceCopy}>
                      <Text style={styles.choiceTitle}>{item.title}</Text>
                      <Text style={styles.choiceDesc}>{item.description}</Text>
                    </View>
                    <View style={styles.radioOuter}>
                      {selected && <View style={styles.radioInner} />}
                    </View>
                  </Pressable>
                )
              })}
            </View>
            {isCache && choice !== '' && (
              <View style={styles.previewBox}>
                <Text style={styles.overline}>YOUR DESIGN</Text>
                <SystemMap active={choice as 'cache' | 'replica' | 'queue'} />
              </View>
            )}
            <Pressable
              disabled={!choice}
              onPress={() => moveTo('explain')}
              style={[styles.primaryBtn, !choice && styles.btnDisabled]}
            >
              <Text style={styles.btnText}>Lock in my choice →</Text>
            </Pressable>
          </>
        )}

        {stage === 'explain' && (
          <>
            <Text style={styles.overline}>
              {isCache ? '2 · EXPLAIN YOUR CHOICE' : '3 · PREDICT THE EFFECT'}
            </Text>
            <Text style={styles.flowTitle}>
              {isCache ? 'Why will this help NovaCart?' : 'Why does this fit the incident?'}
            </Text>
            <Text style={styles.flowSubtitle}>
              Connect your component to the goal, quantify the freshness window or latency impact
              you expect, and name any coordination cost.
            </Text>
            <View style={styles.selectedChip}>
              <View>
                <Text style={styles.overline}>YOU CHOSE</Text>
                <Text style={styles.selectedChipTitle}>{selectedOption?.title}</Text>
              </View>
              <Text style={{ color: '#6fe4b3', fontWeight: '800' }}>✓</Text>
            </View>
            <Text style={styles.fieldLabel}>YOUR REASONING</Text>
            <TextInput
              maxLength={480}
              multiline
              onChangeText={setReason}
              placeholder="This helps because… Responses may be up to… old… Latency changes by… Coordination is needed when…"
              placeholderTextColor="#716b7c"
              style={styles.textArea}
              value={reason}
            />
            <Text style={styles.charCount}>{reason.length}/480</Text>
            {!isCache && (
              <HintDrawer
                hints={[
                  'Give a concrete freshness window when data can be stale.',
                  'Describe whether request latency rises or falls.',
                  'Identify coordination between instances, workers, regions, or data stores.',
                ]}
              />
            )}
            <Pressable
              disabled={reason.trim().length < 20}
              onPress={() => moveTo('feedback')}
              style={[styles.primaryBtn, reason.trim().length < 20 && styles.btnDisabled]}
            >
              <Text style={styles.btnText}>Inspect the consequence →</Text>
            </Pressable>
          </>
        )}

        {stage === 'feedback' && (
          <>
            <Text style={styles.overline}>3 · INSPECT FEEDBACK</Text>
            <Text style={styles.flowTitle}>
              {isCache
                ? choice === 'cache'
                  ? 'Repeated reads drop.'
                  : choice === 'replica'
                    ? 'Reads spread—at a cost.'
                    : 'The queue doesn’t help reads.'
                : isCorrect
                  ? config!.likelyEffect
                  : 'The main bottleneck remains.'}
            </Text>
            {isCache && <SystemMap active={choice as 'cache' | 'replica' | 'queue'} />}
            {condition === 'guided-feedback' ? (
              <>
                <View style={styles.outcomeRow}>
                  <View style={styles.outcomeBox}>
                    <Text style={styles.outcomeLabel}>LIKELY EFFECT</Text>
                    <Text style={styles.outcomeVal}>
                      {isCache
                        ? choice === 'cache'
                          ? 'Fewer DB reads'
                          : choice === 'replica'
                            ? 'Reads distributed'
                            : 'Little change'
                        : isCorrect
                          ? config!.likelyEffect
                          : 'Partial or indirect relief'}
                    </Text>
                  </View>
                  <View style={styles.outcomeBox}>
                    <Text style={styles.outcomeLabel}>PRIMARY RISK</Text>
                    <Text style={styles.outcomeVal}>
                      {isCache
                        ? choice === 'cache'
                          ? 'Stale prices'
                          : choice === 'replica'
                            ? 'Replica lag'
                            : 'Added complexity'
                        : isCorrect
                          ? config!.primaryRisk
                          : 'Goal not fully met'}
                    </Text>
                  </View>
                </View>
                <View style={styles.coachFeedback}>
                  <MicrochipMascot compact />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.overline}>BYTE’S AUTHORED FEEDBACK</Text>
                    <Text style={styles.coachFeedbackBody}>
                      {isCache
                        ? choice === 'cache'
                          ? 'Strong fit for read-heavy, rarely updated data. But cached copies can become stale when catalog data changes.'
                          : choice === 'replica'
                            ? 'A replica distributes reads, but costs more to operate and can still lag behind the primary.'
                            : 'Queues smooth asynchronous work. These catalog reads are synchronous, so requests still hit the database.'
                        : isCorrect
                          ? config!.correctFeedback
                          : config!.wrongFeedback}
                    </Text>
                  </View>
                </View>
                {!isCorrect && (
                  <View style={styles.answerReveal}>
                    <Text style={styles.overline}>STRONGER FIT</Text>
                    <Text style={styles.selectedChipTitle}>
                      {isCache
                        ? 'Add a cache'
                        : config!.options.find((o) => o.id === config!.correctChoice)?.title}
                    </Text>
                  </View>
                )}
              </>
            ) : (
              <View style={styles.adaptiveNote}>
                <Text style={styles.taskCardTitle}>🔒 Feedback withheld for this study path</Text>
                <Text style={styles.taskCardBody}>
                  Your choice is recorded. Continue using your own reasoning.
                </Text>
              </View>
            )}
            <Pressable onPress={() => moveTo('constraint')} style={styles.primaryBtn}>
              <Text style={styles.btnText}>
                {isCache ? 'Continue →' : 'Add a failure constraint →'}
              </Text>
            </Pressable>
          </>
        )}

        {stage === 'constraint' && (
          <>
            <Text style={styles.overline}>
              {isCache ? '4 · NEW INFORMATION' : '4 · THE SYSTEM CHANGED'}
            </Text>
            <Text style={styles.flowTitle}>
              {isCache ? 'A price changed mid-sale.' : config!.constraintTitle}
            </Text>
            <Text style={styles.flowSubtitle}>
              {isCache
                ? 'A manager can update a sale price at any time. Product pages may be briefly out of date, but charging the wrong amount at checkout is unacceptable.'
                : 'Your first design needs one more safeguard.'}
            </Text>
            <View style={styles.constraintCard}>
              <Text style={styles.constraintTag}>
                ⚠️ {isCache ? 'NON-NEGOTIABLE' : 'NEW CONSTRAINT'}
              </Text>
              <Text style={styles.constraintTitle}>
                {isCache ? 'Checkout must charge the latest price.' : config!.constraintTitle}
              </Text>
              <Text style={styles.constraintBody}>
                {isCache
                  ? 'Browsing may use a temporary copy, but checkout must read the current database value before charging.'
                  : config!.constraintBody}
              </Text>
            </View>
            {isCache && <TwoPathRequestDiagram />}
            <View style={styles.coachNote}>
              <MicrochipMascot compact />
              <View style={{ flex: 1 }}>
                <Text style={styles.coachTitle}>
                  {isCache ? 'Separate browsing from buying.' : 'Keep the useful part.'}
                </Text>
                <Text style={styles.coachBody}>
                  {isCache
                    ? 'Decide which request can use a temporary copy and which must check the source of truth.'
                    : 'Add the smallest design change that handles this failure safely.'}
                </Text>
              </View>
            </View>
            <Pressable onPress={() => moveTo('revise')} style={styles.primaryBtn}>
              <Text style={styles.btnText}>↻ Revise the design</Text>
            </Pressable>
          </>
        )}

        {stage === 'revise' && (
          <>
            <Text style={styles.overline}>5 · REVISE YOUR REASONING</Text>
            <Text style={styles.flowTitle}>
              {isCache ? 'Update the request paths.' : 'Handle the new failure mode.'}
            </Text>
            <Text style={styles.flowSubtitle}>
              {isCache
                ? 'Describe what the product page reads, what checkout reads, and how your design prevents an outdated price from being charged.'
                : `${config!.revisionPrompt} Quantify a freshness window or latency effect, and identify any coordination cost introduced by the revision.`}
            </Text>
            {isCache && <TwoPathRequestDiagram />}
            <Text style={styles.fieldLabel}>REVISED DESIGN</Text>
            <TextInput
              maxLength={700}
              multiline
              onChangeText={setRevision}
              placeholder={
                isCache
                  ? 'Product pages would read from… At checkout, the service would…'
                  : config!.revisionPlaceholder
              }
              placeholderTextColor="#716b7c"
              style={[styles.textArea, styles.textAreaTall]}
              value={revision}
            />
            <Text style={styles.charCount}>{revision.length}/700</Text>
            <HintDrawer
              hints={
                isCache
                  ? [
                      'State an acceptable freshness window in seconds or minutes.',
                      'Explain the latency impact on browsing and checkout.',
                      'Name the coordination cost of invalidation or authoritative reads.',
                    ]
                  : [
                      ...config!.hints,
                      'Freshness window or latency impact',
                      'Coordination cost between components',
                    ]
              }
            />
            <Pressable
              disabled={revision.trim().length < (isCache ? 20 : 30)}
              onPress={() => moveTo('checkpoint')}
              style={[
                styles.primaryBtn,
                revision.trim().length < (isCache ? 20 : 30) && styles.btnDisabled,
              ]}
            >
              <Text style={styles.btnText}>Save revision →</Text>
            </Pressable>
          </>
        )}

        {stage === 'checkpoint' && (
          <>
            <Text style={styles.overline}>ADAPTIVE CHECKPOINT</Text>
            <Text style={styles.flowTitle}>
              {isCache ? 'Check the two request paths.' : 'Two quick decisions.'}
            </Text>
            <Text style={styles.flowSubtitle}>
              Your answers choose a guided review or a harder open-ended follow-up.
            </Text>
            <View style={{ gap: 12 }}>
              {checkpointQuestions.map((q, idx) => (
                <View key={q.id} style={styles.checkpointCard}>
                  <Text style={styles.checkpointPrompt}>
                    {idx + 1}. {q.prompt}
                  </Text>
                  <View style={{ gap: 8, marginTop: 10 }}>
                    {q.options.map((opt) => {
                      const chosen = checkpointAnswers[q.id] === opt.id
                      return (
                        <Pressable
                          key={opt.id}
                          onPress={() =>
                            setCheckpointAnswers((prev) => ({ ...prev, [q.id]: opt.id }))
                          }
                          style={[
                            styles.checkpointOption,
                            chosen && styles.checkpointOptionSelected,
                          ]}
                        >
                          <View style={styles.radioOuter}>
                            {chosen && <View style={styles.radioInner} />}
                          </View>
                          <Text style={[styles.checkpointOptionText, chosen && { color: '#fff' }]}>
                            {opt.label}
                          </Text>
                        </Pressable>
                      )
                    })}
                  </View>
                </View>
              ))}
            </View>
            <Pressable
              disabled={!checkpointQuestions.every((q) => checkpointAnswers[q.id])}
              onPress={() => {
                setAdaptiveLevel(
                  checkpointScore === checkpointQuestions.length ? 'stretch' : 'foundation',
                )
                moveTo('adaptive')
              }}
              style={[
                styles.primaryBtn,
                !checkpointQuestions.every((q) => checkpointAnswers[q.id]) && styles.btnDisabled,
              ]}
            >
              <Text style={styles.btnText}>Choose my next challenge →</Text>
            </Pressable>
          </>
        )}

        {stage === 'adaptive' && (() => {
          const isFoundation = adaptiveLevel === 'foundation'
          const foundationOptions = isCache
            ? [
                { id: 'database', title: 'Send every read to the database' },
                { id: 'cache', title: 'Serve repeated reads from a cache' },
                { id: 'queue', title: 'Place each read in a message queue' },
              ]
            : config!.foundation.options
          const correctFoundationId = isCache ? 'cache' : config!.foundation.correctChoice
          const foundationCorrect = foundationChoice === correctFoundationId

          return (
            <>
              <Text style={styles.overline}>
                {isFoundation ? 'FOUNDATION · GUIDED' : 'STRETCH · OPEN ENDED'}
              </Text>
              <Text style={styles.flowTitle}>
                {isFoundation
                  ? isCache
                    ? 'Build the request path.'
                    : 'Reinforce the core pattern.'
                  : isCache
                    ? 'Design for cache failure.'
                    : config!.stretch.title}
              </Text>
              <Text style={styles.flowSubtitle}>
                {isFoundation
                  ? isCache
                    ? 'Thousands of users repeatedly read the same profile bio. It changes only twice a day. Which component should handle repeated reads first?'
                    : config!.foundation.prompt
                  : isCache
                    ? 'The cache becomes unavailable. Keep product browsing available without allowing checkout to trust a stale price.'
                    : config!.stretch.prompt}
              </Text>

              {isFoundation ? (
                <>
                  <View style={{ gap: 8 }}>
                    {foundationOptions.map((opt) => {
                      const sel = foundationChoice === opt.id
                      return (
                        <Pressable
                          key={opt.id}
                          onPress={() => {
                            setFoundationFirstChoice((prev) => prev || opt.id)
                            setFoundationChoice(opt.id)
                          }}
                          style={[styles.choiceCard, sel && styles.choiceCardSelected]}
                        >
                          <Text style={styles.choiceTitle}>{opt.title}</Text>
                          <View style={styles.radioOuter}>
                            {sel && <View style={styles.radioInner} />}
                          </View>
                        </Pressable>
                      )
                    })}
                  </View>
                  {foundationChoice !== '' && (
                    <View
                      style={[
                        styles.adaptiveFeedback,
                        foundationCorrect && styles.adaptiveFeedbackCorrect,
                      ]}
                    >
                      <Text style={styles.adaptiveFeedbackText}>
                        {foundationCorrect
                          ? isCache
                            ? '✓ Exactly. Repeated reads of rarely changing data are a strong cache fit; the database remains the source of truth.'
                            : `✓ ${config!.foundation.feedback}`
                          : '⚠️ That component does not directly solve this request-path problem. Use the feedback and try again.'}
                      </Text>
                    </View>
                  )}
                </>
              ) : (
                <>
                  <Text style={styles.fieldLabel}>YOUR STRETCH DESIGN</Text>
                  <TextInput
                    maxLength={700}
                    multiline
                    onChangeText={setStretchAnswer}
                    placeholder={
                      isCache
                        ? 'If the cache fails, browsing requests would… Checkout would…'
                        : config!.stretch.placeholder
                    }
                    placeholderTextColor="#716b7c"
                    style={[styles.textArea, styles.textAreaTall]}
                    value={stretchAnswer}
                  />
                  <Text style={styles.charCount}>{stretchAnswer.length}/700</Text>
                </>
              )}

              <Pressable
                disabled={
                  isFoundation ? !foundationCorrect : stretchAnswer.trim().length < 30
                }
                onPress={() => moveTo('independent')}
                style={[
                  styles.primaryBtn,
                  (isFoundation ? !foundationCorrect : stretchAnswer.trim().length < 30) &&
                    styles.btnDisabled,
                ]}
              >
                <Text style={styles.btnText}>Continue to independent challenge →</Text>
              </Pressable>
            </>
          )
        })()}

        {stage === 'independent' && (() => {
          const task = isCache ? matchedTasks[transferForm] : config!.transfer
          return (
            <>
              <Text style={styles.overline}>6 · INDEPENDENT CHALLENGE</Text>
              <Text style={styles.flowTitle}>{task.title}</Text>
              <Text style={styles.flowSubtitle}>{task.scenario}</Text>
              <View style={styles.metricGrid}>
                {task.metrics.map(([val, lbl], idx) => (
                  <View key={lbl} style={[styles.metricBox, idx === 2 && styles.metricDanger]}>
                    <Text style={[styles.metricVal, idx === 2 && { color: '#ff8195' }]}>{val}</Text>
                    <Text style={styles.metricLbl}>{lbl}</Text>
                  </View>
                ))}
              </View>
              <View style={styles.taskCard}>
                <Text style={styles.taskCardTitle}>🛡️ Unguided transfer task</Text>
                <Text style={styles.taskCardBody}>
                  {task.task} Explain the request path, the component you would add, and one
                  trade-off. There are no hints or choices.
                </Text>
              </View>
              <Text style={styles.fieldLabel}>YOUR DESIGN</Text>
              <TextInput
                maxLength={900}
                multiline
                onChangeText={setIndependentAnswer}
                placeholder="A request would first… The component would… The trade-off is…"
                placeholderTextColor="#716b7c"
                style={[styles.textArea, styles.textAreaTall]}
                value={independentAnswer}
              />
              <Text style={styles.charCount}>{independentAnswer.length}/900</Text>
              <Text style={styles.privacyNote}>
                🔒 Earlier answers are locked during this independent task.
              </Text>
              {saveStatus === 'failed' && (
                <View style={styles.saveErrorBox}>
                  <Text style={styles.saveErrorText}>
                    ⚠️ Your draft is safe on this device. Check your connection and retry the save.
                  </Text>
                </View>
              )}
              <Pressable
                disabled={independentAnswer.trim().length < 30 || saveStatus === 'saving'}
                onPress={() => void completeChallenge()}
                style={[
                  styles.primaryBtn,
                  (independentAnswer.trim().length < 30 || saveStatus === 'saving') &&
                    styles.btnDisabled,
                ]}
              >
                <Text style={styles.btnText}>
                  {saveStatus === 'saving'
                    ? 'Saving to account…'
                    : saveStatus === 'failed'
                      ? '↻ Retry save'
                      : 'Complete challenge ✓'}
                </Text>
              </Pressable>
            </>
          )
        })()}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

export default function App() {
  const [tab, setTab] = useState<Tab>('Practice')
  const [returnTab, setReturnTab] = useState<Tab>('Practice')
  const [inLesson, setInLesson] = useState(false)
  const [selectedScenario, setSelectedScenario] = useState<ScenarioId>('cache')
  const [sessionMode, setSessionMode] = useState<'immediate' | 'delayed'>('immediate')
  const [restoreDraft, setRestoreDraft] = useState(false)
  const [attemptKey, setAttemptKey] = useState(0)

  const [user, setUser] = useState<AppUser | null>(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login')
  const [authEmail, setAuthEmail] = useState('')
  const [authPassword, setAuthPassword] = useState('')
  const [authUsername, setAuthUsername] = useState('')
  const [syncMessage, setSyncMessage] = useState('')
  const [isSyncing, setIsSyncing] = useState(false)

  const [completedScenarios, setCompletedScenarios] = useState<ScenarioId[]>([])
  const [studyCondition, setStudyCondition] = useState<'guided-feedback' | 'practice-only'>(
    'guided-feedback',
  )
  const [currentStreak, setCurrentStreak] = useState(0)
  const [totalAttemptCount, setTotalAttemptCount] = useState(0)
  const [followUpRetryCount, setFollowUpRetryCount] = useState(0)

  const [showOnboarding, setShowOnboarding] = useState(false)

  // Learn tab states
  const [openLearnCats, setOpenLearnCats] = useState<Record<string, boolean>>({
    Performance: true,
  })
  const [premiumPreview, setPremiumPreview] = useState<{
    id: PremiumScenarioId
    title: string
    description: string
    cases: string[]
  } | null>(null)

  // Explore tab states
  const [exploreQuery, setExploreQuery] = useState('')
  const [exploreCategory, setExploreCategory] = useState('All')
  const [suggestionCategory, setSuggestionCategory] = useState('Performance')
  const [customCategory, setCustomCategory] = useState('')
  const [suggestionTopic, setSuggestionTopic] = useState('')
  const [suggestions, setSuggestions] = useState<TopicSuggestion[]>([])

  // Profile tab states
  const [expandedProfileCat, setExpandedProfileCat] = useState<string | null>(null)
  const [showUnsubscribeModal, setShowUnsubscribeModal] = useState(false)

  const refreshAllData = async () => {
    const progress = await callBlipApi('progress')
    if (progress?.success) {
      setCompletedScenarios((progress.completedScenarios ?? []) as ScenarioId[])
      if (progress.condition) setStudyCondition(progress.condition)
      setCurrentStreak(progress.currentStreak ?? 0)
      setTotalAttemptCount(progress.totalAttemptCount ?? 0)
      setFollowUpRetryCount(progress.followUpRetryCount ?? 0)
    }
    const sugRes = await callBlipApi('loadSuggestions')
    if (sugRes?.success && Array.isArray(sugRes.suggestions)) {
      setSuggestions(sugRes.suggestions)
    } else {
      const localRaw = await getStore('blip-topic-suggestions')
      if (localRaw) {
        try {
          setSuggestions(JSON.parse(localRaw))
        } catch {
          // Ignore
        }
      }
    }
  }

  useEffect(() => {
    ;(async () => {
      const session = await callBlipApi('session')
      if (session?.user) {
        setUser(session.user)
        const seen = await getStore('blip-onboarding-seen')
        setShowOnboarding(seen !== 'true')
        await refreshAllData()
        const draft = await latestDraftFor(session.user.id)
        if (draft) {
          setRestoreDraft(true)
          setSelectedScenario(draft.scenarioId)
          setTab('Practice')
          setInLesson(true)
          setAttemptKey((k) => k + 1)
        }
      }
      setAuthChecked(true)
    })()
  }, [])

  const submitAuth = async () => {
    setIsSyncing(true)
    setSyncMessage('')
    const res =
      authMode === 'signup'
        ? await callBlipApi('signup', {
            email: authEmail,
            password: authPassword,
            username: authUsername,
          })
        : await callBlipApi('login', { email: authEmail, password: authPassword })
    if (!res?.success) {
      setSyncMessage(res?.error || 'Authentication failed.')
      setIsSyncing(false)
      return
    }
    setUser(res.user)
    const seen = await getStore('blip-onboarding-seen')
    setShowOnboarding(seen !== 'true')
    await refreshAllData()
    const draft = await latestDraftFor(res.user.id)
    if (draft) {
      setRestoreDraft(true)
      setSelectedScenario(draft.scenarioId)
      setTab('Practice')
      setInLesson(true)
      setAttemptKey((k) => k + 1)
    }
    setIsSyncing(false)
  }

  const openPractice = (
    scenarioId: ScenarioId = 'cache',
    nextMode: 'immediate' | 'delayed' = 'immediate',
  ) => {
    setReturnTab(tab)
    setRestoreDraft(false)
    setSelectedScenario(scenarioId)
    setSessionMode(nextMode)
    setTab('Practice')
    setInLesson(true)
    setAttemptKey((k) => k + 1)
  }

  const exitBaselineToReturnTab = () => {
    setRestoreDraft(false)
    setInLesson(false)
    setSessionMode('immediate')
    setTab(returnTab)
  }

  const exitScenario = () => {
    setRestoreDraft(false)
    setInLesson(false)
    setSessionMode('immediate')
  }

  const handleCompleteScenario = async (
    scenarioId: ScenarioId,
    attempt: {
      attemptId: string
      contentVersion: string
      startedAt: string
      studyOrder: string
      responses: Record<string, string | number | null>
      interactionEvents: InteractionEvent[]
    },
  ) => {
    try {
      const res = await callBlipApi('saveAttempt', { scenarioId, sessionMode, ...attempt })
      if (!res?.success) {
        setSyncMessage(res?.error || 'Could not sync attempt.')
        return { success: false as const, error: res?.error || 'Could not sync attempt.' }
      }
      setSyncMessage('Saved to account')
      await refreshAllData()
      return { success: true as const }
    } catch {
      const error = 'This attempt could not be synced.'
      setSyncMessage(error)
      return { success: false as const, error }
    }
  }

  const handleUpgrade = async () => {
    setIsSyncing(true)
    const res = await callBlipApi('upgrade')
    setIsSyncing(false)
    if (!res?.success) {
      setSyncMessage(res?.error || 'Upgrade failed.')
      return false
    }
    setUser(res.user)
    setSyncMessage('Blip Pro unlocked.')
    return true
  }

  const handleUnsubscribe = async () => {
    setIsSyncing(true)
    const res = await callBlipApi('unsubscribe')
    setIsSyncing(false)
    if (!res?.success) {
      setSyncMessage(res?.error || 'Could not update subscription.')
      return false
    }
    setUser(res.user)
    setSyncMessage('Blip Pro subscription ended. Your progress is still saved.')
    return true
  }

  const handleCreateSuggestion = async () => {
    const topic = suggestionTopic.trim()
    if (topic.length < 3) return
    const resolvedCat =
      suggestionCategory === 'Other' && customCategory.trim().length > 0
        ? customCategory.trim().slice(0, 40)
        : suggestionCategory

    const res = await callBlipApi('createSuggestion', { category: resolvedCat, topic })
    if (res?.success && res.suggestion) {
      setSuggestions((prev) => [res.suggestion, ...prev])
    } else {
      const next = [
        { id: makeUuid(), category: resolvedCat, topic: topic.slice(0, 80), upvotes: 1 },
        ...suggestions,
      ]
      setSuggestions(next)
      await setStore('blip-topic-suggestions', JSON.stringify(next))
    }
    setSuggestionTopic('')
    setCustomCategory('')
  }

  const handleToggleUpvote = async (id: string) => {
    const res = await callBlipApi('toggleUpvote', { suggestionId: id })
    if (res?.success) {
      setSuggestions((prev) =>
        prev.map((s) =>
          s.id === id ? { ...s, upvotes: res.upvotes, hasUpvoted: res.hasUpvoted } : s,
        ),
      )
    } else {
      const next = suggestions.map((s) =>
        s.id === id ? { ...s, upvotes: s.upvotes + 1, hasUpvoted: true } : s,
      )
      setSuggestions(next)
      await setStore('blip-topic-suggestions', JSON.stringify(next))
    }
  }

  if (!authChecked || !user) {
    return (
      <SafeAreaView style={styles.screenShell}>
        {!authChecked ? (
          <View style={styles.centerBox}>
            <ActivityIndicator color="#ad8aff" size="large" />
          </View>
        ) : (
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.authContainer}
          >
            <View style={{ alignItems: 'center', marginBottom: 10 }}>
              <MicrochipMascot />
            </View>
            <Text style={styles.overline}>BLIP ACCOUNT</Text>
            <Text style={styles.flowTitle}>
              {authMode === 'signup' ? 'Create your learning profile.' : 'Welcome back.'}
            </Text>
            <Text style={styles.flowSubtitle}>
              Your answers, progress, and follow-up sessions stay connected securely across devices.
            </Text>
            {authMode === 'signup' && (
              <TextInput
                autoCapitalize="none"
                onChangeText={setAuthUsername}
                placeholder="Username"
                placeholderTextColor="#716b7c"
                style={styles.authInput}
                value={authUsername}
              />
            )}
            <TextInput
              autoCapitalize="none"
              keyboardType="email-address"
              onChangeText={setAuthEmail}
              placeholder="Email"
              placeholderTextColor="#716b7c"
              style={styles.authInput}
              value={authEmail}
            />
            <TextInput
              onChangeText={setAuthPassword}
              placeholder="Password"
              placeholderTextColor="#716b7c"
              secureTextEntry
              style={styles.authInput}
              value={authPassword}
            />
            {!!syncMessage && <Text style={styles.errorText}>{syncMessage}</Text>}
            <Pressable
              disabled={isSyncing || !authEmail || !authPassword}
              onPress={() => void submitAuth()}
              style={[
                styles.primaryBtn,
                (isSyncing || !authEmail || !authPassword) && styles.btnDisabled,
              ]}
            >
              <Text style={styles.btnText}>
                {authMode === 'signup' ? 'Create account →' : 'Log in →'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setAuthMode((m) => (m === 'login' ? 'signup' : 'login'))
                setSyncMessage('')
              }}
              style={styles.secondaryBtn}
            >
              <Text style={styles.btnText}>
                {authMode === 'login' ? 'Create an account' : 'I already have an account'}
              </Text>
            </Pressable>
          </KeyboardAvoidingView>
        )}
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={styles.screenShell}>
      {/* First-time Onboarding Modal */}
      <Modal animationType="fade" transparent visible={showOnboarding}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={{ alignItems: 'center', marginBottom: 10 }}>
              <MicrochipMascot />
            </View>
            <Text style={styles.overline}>WELCOME TO BLIP</Text>
            <Text style={styles.flowTitle}>Design first. Learn from the consequence.</Text>
            <Text style={styles.flowSubtitle}>
              Each lesson asks for your own plan before revealing choices. You’ll adapt when the
              system changes, then prove the idea on a new scenario.
            </Text>
            <Text style={styles.bulletLine}>• Complete one lesson per day to build your streak.</Text>
            <Text style={styles.bulletLine}>
              • Return from Profile for delayed retention checks.
            </Text>
            <Text style={[styles.bulletLine, { marginBottom: 16 }]}>
              • Your responses and progress sync securely across devices.
            </Text>
            <Pressable
              onPress={async () => {
                await setStore('blip-onboarding-seen', 'true')
                setShowOnboarding(false)
              }}
              style={styles.primaryBtn}
            >
              <Text style={styles.btnText}>Start learning →</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Active Lesson Flow */}
      {inLesson ? (
        <LessonFlow
          key={attemptKey}
          condition={studyCondition}
          isRetryAttempt={completedScenarios.includes(selectedScenario)}
          onBaselineExit={exitBaselineToReturnTab}
          onComplete={handleCompleteScenario}
          onContinueAdvanced={
            isPremiumScenarioId(selectedScenario)
              ? undefined
              : () => {
                  const freeId = selectedScenario as FreeScenarioId
                  if (user.isPremium) {
                    openPractice(pairedPremiumScenarioIds[freeId])
                  } else {
                    exitScenario()
                    setTab('Learn')
                  }
                }
          }
          onExit={exitScenario}
          restoreDraft={restoreDraft}
          scenarioId={selectedScenario}
          sessionMode={sessionMode}
          userId={user.id}
        />
      ) : (
        <>
          {/* PRACTICE TAB */}
          {tab === 'Practice' && (() => {
            const unfinished = scenarioLibrary.filter((s) => !completedScenarios.includes(s.id))
            const completed = scenarioLibrary.filter((s) => completedScenarios.includes(s.id))
            const ready = unfinished[0] ?? scenarioLibrary[0]
            const upNext = unfinished.slice(1, 4)
            const allComplete = unfinished.length === 0

            return (
              <ScrollView contentContainerStyle={styles.tabScroll}>
                <PageHeading eyebrow="YOUR SIMULATOR" streak={currentStreak} title="Practice lab" />
                <View style={styles.resumeCard}>
                  <View style={styles.resumeTop}>
                    <View style={styles.statusDot} />
                    <Text style={styles.statusText}>
                      {allComplete ? 'ALL COMPLETE' : 'READY TO PLAY'}
                    </Text>
                    <View style={styles.diffBadge}>
                      <Text style={styles.diffBadgeText}>
                        {completed.length}/{scenarioLibrary.length} DONE
                      </Text>
                    </View>
                  </View>

                  <View style={styles.scenarioArt}>
                    {ready.id === 'cache' ? (
                      <SystemMap stressed />
                    ) : (
                      <Text style={{ fontSize: 32 }}>⚡</Text>
                    )}
                  </View>

                  <Text style={styles.overline}>
                    {allComplete
                      ? 'REPLAY ANY CONCEPT'
                      : `${ready.concept.toUpperCase()} · ${ready.category.toUpperCase()}`}
                  </Text>
                  <Text style={styles.cardTitle}>{ready.title}</Text>
                  <Text style={styles.cardBody}>
                    {allComplete
                      ? 'You finished the full system design path. Replay any scenario below to sharpen your reasoning.'
                      : `Your next unfinished lesson focuses on ${ready.concept.toLowerCase()}.`}
                  </Text>

                  <View style={styles.metaRow}>
                    <Text style={styles.metaItem}>🕒 {ready.time}</Text>
                    <Text style={styles.metaItem}>✦ +40 XP</Text>
                    <Text style={[styles.metaItem, { marginLeft: 'auto' }]}>🛡️ No AI feedback</Text>
                  </View>

                  <Pressable onPress={() => openPractice(ready.id)} style={styles.primaryBtn}>
                    <Text style={styles.btnText}>
                      {allComplete ? 'Replay scenario →' : 'Start next lesson →'}
                    </Text>
                  </Pressable>
                </View>

                <View style={styles.coachNote}>
                  <MicrochipMascot compact />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.coachTitle}>You make the call.</Text>
                    <Text style={styles.coachBody}>
                      I’ll show the consequences, not hand you the answer.
                    </Text>
                  </View>
                </View>

                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionHeaderText}>UP NEXT</Text>
                  <Text style={styles.sectionHeaderText}>{unfinished.length} UNFINISHED</Text>
                </View>
                {upNext.map((s) => (
                  <Pressable
                    key={s.id}
                    onPress={() => openPractice(s.id)}
                    style={styles.miniRow}
                  >
                    <View style={styles.miniIcon}>
                      <Text style={{ color: '#ad8aff', fontWeight: '800' }}>◈</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.miniTitle}>{s.title}</Text>
                      <Text style={styles.miniSub}>
                        {s.concept} · {s.time}
                      </Text>
                    </View>
                    <Text style={styles.chevron}>›</Text>
                  </Pressable>
                ))}

                {completed.length > 0 && (
                  <>
                    <View style={styles.sectionHeader}>
                      <Text style={styles.sectionHeaderText}>COMPLETED · RETRY ANYTIME</Text>
                      <Text style={styles.sectionHeaderText}>{completed.length} DONE</Text>
                    </View>
                    {completed.map((s) => (
                      <Pressable
                        key={s.id}
                        onPress={() => openPractice(s.id)}
                        style={styles.miniRow}
                      >
                        <View style={styles.miniIcon}>
                          <Text style={{ color: '#6fe4b3', fontWeight: '800' }}>✓</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.miniTitle}>{s.title}</Text>
                          <Text style={styles.miniSub}>{s.concept} · Retry lesson</Text>
                        </View>
                        <Text style={styles.chevron}>↻</Text>
                      </Pressable>
                    ))}
                  </>
                )}
              </ScrollView>
            )
          })()}

          {/* LEARN TAB */}
          {tab === 'Learn' && (() => {
            const concepts = scenarioLibrary.map((s) => ({
              ...s,
              text: conceptSummaries[s.id],
              status: s.id === 'cache' ? 'PRACTICE' : 'PLAY',
            }))
            const nextConcept =
              concepts.find((c) => !completedScenarios.includes(c.id)) ?? concepts[0]

            return (
              <ScrollView contentContainerStyle={styles.tabScroll}>
                <PageHeading eyebrow="BUILDING BLOCKS" streak={currentStreak} title="Learn" />
                <View style={styles.learningHero}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.overline}>FOCUS FOR TODAY</Text>
                    <Text style={[styles.cardTitle, { fontSize: 20 }]}>{nextConcept.title}</Text>
                    <Text style={styles.cardBody}>{nextConcept.text}</Text>
                    <Pressable
                      onPress={() => openPractice(nextConcept.id)}
                      style={[styles.primaryBtn, { minHeight: 42 }]}
                    >
                      <Text style={styles.btnText}>Continue learning →</Text>
                    </Pressable>
                  </View>
                  <MicrochipMascot compact />
                </View>

                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionHeaderText}>SYSTEM DESIGN PATH</Text>
                  <Text style={styles.sectionHeaderText}>{scenarioLibrary.length} CONCEPTS</Text>
                </View>
                <Text style={styles.helperIntro}>
                  Open a category to see every standard lesson and its matching Blip Pro production
                  lab.
                </Text>

                {categoryLearningOrder.map((cat) => {
                  const catConcepts = concepts.filter((c) => c.category === cat)
                  const doneInCat = catConcepts.filter((c) =>
                    completedScenarios.includes(c.id),
                  ).length
                  const isOpen = Boolean(openLearnCats[cat])

                  return (
                    <View key={cat} style={styles.learnCategoryBox}>
                      <Pressable
                        onPress={() =>
                          setOpenLearnCats((prev) => ({ ...prev, [cat]: !prev[cat] }))
                        }
                        style={styles.learnCategoryHeader}
                      >
                        <View style={styles.miniIcon}>
                          <Text style={{ color: '#ad8aff', fontWeight: '800' }}>❖</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.miniTitle}>{cat}</Text>
                          <Text style={styles.miniSub}>
                            {catConcepts.length} standard · {catConcepts.length} Pro
                          </Text>
                        </View>
                        <View style={styles.catProgressBadge}>
                          <Text style={styles.catProgressText}>
                            {doneInCat}/{catConcepts.length}
                          </Text>
                        </View>
                        <Text style={styles.chevron}>{isOpen ? '▾' : '▸'}</Text>
                      </Pressable>

                      {isOpen && (
                        <View style={styles.learnCategoryBody}>
                          {catConcepts.map((c) => {
                            const proId = pairedPremiumScenarioIds[c.id]
                            const proCfg = scenarioConfigs[proId]
                            const isDone = completedScenarios.includes(c.id)
                            return (
                              <View key={c.id} style={styles.lessonPairBox}>
                                <Pressable
                                  onPress={() => openPractice(c.id)}
                                  style={[styles.conceptRow, isDone && styles.conceptRowDone]}
                                >
                                  <View style={{ flex: 1 }}>
                                    <Text style={styles.overline}>STANDARD LESSON</Text>
                                    <Text style={styles.miniTitle}>{c.title}</Text>
                                    <Text style={styles.conceptDesc}>{c.text}</Text>
                                  </View>
                                  <View style={styles.recPill}>
                                    <Text style={styles.recPillText}>
                                      {isDone ? 'RETRY' : c.status}
                                    </Text>
                                  </View>
                                </Pressable>

                                <Pressable
                                  onPress={() => {
                                    if (user.isPremium) openPractice(proId)
                                    else
                                      setPremiumPreview({
                                        id: proId,
                                        title: proCfg.title,
                                        description: `Advanced ${c.concept.toLowerCase()} practice with production constraints, operational signals, and recovery trade-offs.`,
                                        cases: [
                                          proCfg.constraintTitle,
                                          proCfg.stretch.title,
                                          proCfg.transfer.title,
                                        ],
                                      })
                                  }}
                                  style={styles.proRow}
                                >
                                  <View
                                    style={[
                                      styles.proLockBox,
                                      user.isPremium && styles.proLockBoxActive,
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        styles.proLockText,
                                        user.isPremium && { color: '#1a1005' },
                                      ]}
                                    >
                                      {user.isPremium ? 'PRO' : '🔒'}
                                    </Text>
                                  </View>
                                  <View style={{ flex: 1 }}>
                                    <Text style={styles.proOverline}>
                                      {user.isPremium ? 'BLIP PRO · READY' : 'BLIP PRO · PREVIEW'}
                                    </Text>
                                    <Text style={styles.miniTitle}>{proCfg.title}</Text>
                                  </View>
                                  <Text style={styles.chevron}>›</Text>
                                </Pressable>
                              </View>
                            )
                          })}
                        </View>
                      )}
                    </View>
                  )
                })}

                <Modal
                  animationType="fade"
                  onRequestClose={() => setPremiumPreview(null)}
                  transparent
                  visible={Boolean(premiumPreview)}
                >
                  <View style={styles.modalBackdrop}>
                    <View style={styles.modalCard}>
                      <Text style={styles.overline}>🔒 PREMIUM PREVIEW</Text>
                      <Text style={styles.flowTitle}>{premiumPreview?.title}</Text>
                      <Text style={styles.flowSubtitle}>{premiumPreview?.description}</Text>
                      <Text style={[styles.miniTitle, { marginBottom: 6 }]}>
                        Extra practice cases
                      </Text>
                      {premiumPreview?.cases.map((item) => (
                        <Text key={item} style={styles.bulletLine}>
                          • {item}
                        </Text>
                      ))}
                      <View style={[styles.adaptiveNote, { marginTop: 12 }]}>
                        <Text style={styles.taskCardBody}>
                          ✦ Premium modules add longer incidents, more constraint changes, and
                          deeper decision records. Core lessons remain fully playable.
                        </Text>
                      </View>
                      <Pressable
                        disabled={isSyncing}
                        onPress={async () => {
                          if (await handleUpgrade()) setPremiumPreview(null)
                        }}
                        style={styles.primaryBtn}
                      >
                        <Text style={styles.btnText}>
                          {isSyncing ? 'Unlocking Blip Pro…' : 'Upgrade to Blip Pro →'}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => setPremiumPreview(null)}
                        style={styles.secondaryBtn}
                      >
                        <Text style={styles.btnText}>Not now</Text>
                      </Pressable>
                    </View>
                  </View>
                </Modal>
              </ScrollView>
            )
          })()}

          {/* EXPLORE TAB */}
          {tab === 'Explore' && (() => {
            const filterCats = ['All', ...categoryLearningOrder]
            const suggestCats = [...categoryLearningOrder, 'Other']
            const filtered = scenarioLibrary.filter((s) => {
              const matchesQ = `${s.title} ${s.category} ${s.concept}`
                .toLowerCase()
                .includes(exploreQuery.toLowerCase())
              const matchesC = exploreCategory === 'All' || s.category === exploreCategory
              return matchesQ && matchesC
            })

            return (
              <ScrollView contentContainerStyle={styles.tabScroll}>
                <PageHeading eyebrow="SCENARIO LIBRARY" streak={currentStreak} title="Explore" />
                <TextInput
                  onChangeText={setExploreQuery}
                  placeholder="🔍 Search systems or skills"
                  placeholderTextColor="#a39eaf"
                  style={styles.searchInput}
                  value={exploreQuery}
                />

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={{ marginTop: 10 }}
                >
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {filterCats.map((cat) => {
                      const active = exploreCategory === cat
                      return (
                        <Pressable
                          key={cat}
                          onPress={() => setExploreCategory(cat)}
                          style={[styles.filterPill, active && styles.filterPillActive]}
                        >
                          <Text
                            style={[styles.filterPillText, active && { color: '#cdb1ff' }]}
                          >
                            {cat}
                          </Text>
                        </Pressable>
                      )
                    })}
                  </View>
                </ScrollView>

                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionHeaderText}>GUIDED SCENARIOS</Text>
                  <Text style={styles.sectionHeaderText}>{filtered.length} RESULTS</Text>
                </View>

                {filtered.map((s) => {
                  const done = completedScenarios.includes(s.id)
                  return (
                    <Pressable
                      key={s.id}
                      onPress={() => openPractice(s.id)}
                      style={[styles.miniRow, done && styles.conceptRowDone]}
                    >
                      <View style={styles.miniIcon}>
                        <Text style={{ color: done ? '#6fe4b3' : '#ad8aff', fontWeight: '800' }}>
                          {done ? '✓' : '◈'}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.overline}>{s.category.toUpperCase()}</Text>
                        <Text style={styles.miniTitle}>{s.title}</Text>
                        <Text style={styles.miniSub}>
                          {s.concept} · {s.time}
                        </Text>
                      </View>
                      <Text style={styles.chevron}>{done ? '✓' : '›'}</Text>
                    </Pressable>
                  )
                })}

                {/* Suggest a new topic */}
                <View style={styles.suggestionCard}>
                  <Text style={styles.overline}>✦ COMMUNITY INPUT</Text>
                  <Text style={styles.cardHeadingSmall}>Suggest a new topic</Text>
                  <Text style={styles.cardBodySmall}>
                    What system design concept should Blip cover next?
                  </Text>
                  <View style={styles.suggestCatWrap}>
                    {suggestCats.map((cat) => {
                      const active = suggestionCategory === cat
                      return (
                        <Pressable
                          key={cat}
                          onPress={() => setSuggestionCategory(cat)}
                          style={[styles.filterPill, active && styles.filterPillActive]}
                        >
                          <Text
                            style={[styles.filterPillText, active && { color: '#d2b9ff' }]}
                          >
                            {cat}
                          </Text>
                        </Pressable>
                      )
                    })}
                  </View>
                  {suggestionCategory === 'Other' && (
                    <TextInput
                      maxLength={40}
                      onChangeText={setCustomCategory}
                      placeholder="Custom category (e.g. Distributed Consensus)"
                      placeholderTextColor="#716b7c"
                      style={[styles.authInput, { marginBottom: 8 }]}
                      value={customCategory}
                    />
                  )}
                  <TextInput
                    maxLength={80}
                    onChangeText={setSuggestionTopic}
                    placeholder="Proposed topic (e.g. Consistent Hashing)"
                    placeholderTextColor="#716b7c"
                    style={styles.authInput}
                    value={suggestionTopic}
                  />
                  <Pressable
                    disabled={suggestionTopic.trim().length < 3}
                    onPress={() => void handleCreateSuggestion()}
                    style={[
                      styles.primaryBtn,
                      suggestionTopic.trim().length < 3 && styles.btnDisabled,
                    ]}
                  >
                    <Text style={styles.btnText}>Submit suggestion →</Text>
                  </Pressable>
                </View>

                {suggestions.length > 0 && (
                  <>
                    <View style={styles.sectionHeader}>
                      <Text style={styles.sectionHeaderText}>COMMUNITY REQUESTED TOPICS</Text>
                      <Text style={styles.sectionHeaderText}>{suggestions.length} REQUESTED</Text>
                    </View>
                    {suggestions.map((sug) => (
                      <View key={sug.id} style={styles.communityRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.overline}>{sug.category.toUpperCase()}</Text>
                          <Text style={styles.miniTitle}>{sug.topic}</Text>
                          <Text style={styles.underReviewTag}>UNDER REVIEW</Text>
                        </View>
                        <Pressable
                          onPress={() => void handleToggleUpvote(sug.id)}
                          style={[
                            styles.upvoteBtn,
                            sug.hasUpvoted && { borderColor: '#ad8aff', backgroundColor: '#37245b' },
                          ]}
                        >
                          <Text style={styles.upvoteText}>▲ {sug.upvotes}</Text>
                        </Pressable>
                      </View>
                    ))}
                  </>
                )}
              </ScrollView>
            )
          })()}

          {/* PROFILE TAB */}
          {tab === 'Profile' && (() => {
            const completed = completedScenarios.flatMap((id) => {
              const found = scenarioLibrary.find((s) => s.id === id)
              return found ? [found] : []
            })
            const progressPct = Math.round((completed.length / scenarioLibrary.length) * 100)

            return (
              <ScrollView contentContainerStyle={styles.tabScroll}>
                <PageHeading eyebrow="YOUR ACTIVITY" streak={currentStreak} title="Progress" />
                <View style={styles.profileCard}>
                  <MicrochipMascot compact />
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={styles.overline}>LEARNER PROFILE</Text>
                      {user.isPremium && (
                        <View style={styles.proPill}>
                          <Text style={styles.proPillText}>BLIP PRO</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.cardHeadingSmall}>@{user.username}</Text>
                    <Text style={styles.cardBodySmall}>{user.email}</Text>
                  </View>
                </View>

                {!user.isPremium ? (
                  <View style={styles.upgradeCard}>
                    <Text style={styles.proOverline}>🔒 BLIP PRO</Text>
                    <Text style={styles.cardHeadingSmall}>Unlock advanced architecture labs</Text>
                    <Text style={styles.cardBodySmall}>
                      Continue every core concept with its matched production lab.
                    </Text>
                    <Pressable
                      disabled={isSyncing}
                      onPress={() => void handleUpgrade()}
                      style={styles.primaryBtn}
                    >
                      <Text style={styles.btnText}>
                        {isSyncing ? 'Upgrading…' : 'Upgrade to Blip Pro'}
                      </Text>
                    </Pressable>
                  </View>
                ) : (
                  <View style={[styles.upgradeCard, { borderColor: '#6a4a9b' }]}>
                    <Text style={styles.proOverline}>✦ ACTIVE SUBSCRIPTION</Text>
                    <Text style={styles.cardHeadingSmall}>All 14 advanced labs are unlocked</Text>
                    <Pressable
                      onPress={() => setShowUnsubscribeModal(true)}
                      style={styles.secondaryBtn}
                    >
                      <Text style={styles.btnText}>Manage Blip Pro</Text>
                    </Pressable>
                  </View>
                )}

                <Pressable
                  onPress={async () => {
                    await callBlipApi('logout')
                    setUser(null)
                    setCompletedScenarios([])
                    setCurrentStreak(0)
                    setTab('Practice')
                  }}
                  style={styles.secondaryBtn}
                >
                  <Text style={styles.btnText}>Log out</Text>
                </Pressable>

                <View style={styles.statsGrid}>
                  <View style={styles.statBox}>
                    <Text style={styles.statVal}>{completed.length}</Text>
                    <Text style={styles.statLbl}>initial lessons</Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={styles.statVal}>{followUpRetryCount}</Text>
                    <Text style={styles.statLbl}>follow-up retries</Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={styles.statVal}>{totalAttemptCount}</Text>
                    <Text style={styles.statLbl}>total attempts</Text>
                  </View>
                </View>

                {completed.length > 0 && (
                  <View style={styles.followUpCard}>
                    <Text style={styles.overline}>🕒 DELAYED FOLLOW-UP</Text>
                    <Text style={styles.cardHeadingSmall}>Check what you retained</Text>
                    <Text style={styles.cardBodySmall}>
                      Return to a completed lesson without seeing your previous answers.
                    </Text>
                    <Pressable
                      onPress={() => openPractice(completed[completed.length - 1].id, 'delayed')}
                      style={styles.primaryBtn}
                    >
                      <Text style={styles.btnText}>Start retention check →</Text>
                    </Pressable>
                  </View>
                )}

                {/* Connected Category Learning Path */}
                <View style={styles.sectionCard}>
                  <View style={[styles.sectionHeader, { marginTop: 0 }]}>
                    <Text style={styles.sectionHeaderText}>LEARNING PATH</Text>
                    <Text style={styles.sectionHeaderText}>
                      {completed.length} / {scenarioLibrary.length} LESSONS
                    </Text>
                  </View>

                  <View style={{ gap: 10 }}>
                    {categoryLearningOrder.map((cat, idx) => {
                      const catLessons = scenarioLibrary.filter((s) => s.category === cat)
                      const doneLessons = catLessons.filter((s) =>
                        completedScenarios.includes(s.id),
                      )
                      const remLessons = catLessons.filter(
                        (s) => !completedScenarios.includes(s.id),
                      )
                      const isDone = catLessons.length > 0 && doneLessons.length === catLessons.length
                      const hasProg = doneLessons.length > 0
                      const isExp = expandedProfileCat === cat
                      const pct =
                        catLessons.length > 0
                          ? Math.round((doneLessons.length / catLessons.length) * 100)
                          : 0

                      return (
                        <View key={cat} style={styles.pathItemRow}>
                          <View style={styles.pathRailCol}>
                            <View
                              style={[
                                styles.pathNode,
                                isDone && styles.pathNodeDone,
                                !isDone && hasProg && styles.pathNodeStarted,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.pathNodeText,
                                  isDone && { color: '#6fe4b3' },
                                  !isDone && hasProg && { color: '#d2b9ff' },
                                ]}
                              >
                                {isDone ? '✓' : idx + 1}
                              </Text>
                            </View>
                            {idx < categoryLearningOrder.length - 1 && (
                              <View style={styles.pathLine} />
                            )}
                          </View>

                          <View style={styles.pathCard}>
                            <View style={styles.catBarTrack}>
                              <View style={[styles.catBarFill, { width: `${pct}%` }]} />
                            </View>
                            <Pressable
                              onPress={() =>
                                setExpandedProfileCat((prev) => (prev === cat ? null : cat))
                              }
                              style={styles.pathCardHeader}
                            >
                              <View style={{ flex: 1 }}>
                                <Text style={styles.miniTitle}>{cat}</Text>
                                <Text style={styles.miniSub}>
                                  {doneLessons.length} / {catLessons.length} lessons complete
                                </Text>
                              </View>
                              <Text style={styles.chevron}>{isExp ? '▾' : '▸'}</Text>
                            </Pressable>

                            {isExp && (
                              <View style={styles.pathDrawer}>
                                {doneLessons.length === 0 && (
                                  <Text style={styles.miniSub}>
                                    Complete a lesson in this category to start this stage.
                                  </Text>
                                )}
                                {[...doneLessons, ...remLessons].map((les) => {
                                  const lDone = completedScenarios.includes(les.id)
                                  return (
                                    <Pressable
                                      key={les.id}
                                      onPress={() => openPractice(les.id)}
                                      style={[
                                        styles.pathLessonRow,
                                        lDone && styles.conceptRowDone,
                                      ]}
                                    >
                                      <Text
                                        style={{
                                          color: lDone ? '#6fe4b3' : '#a39eaf',
                                          fontWeight: '800',
                                        }}
                                      >
                                        {lDone ? '✓' : '○'}
                                      </Text>
                                      <View style={{ flex: 1 }}>
                                        <Text style={styles.miniTitle}>{les.concept}</Text>
                                        <Text style={styles.miniSub}>
                                          {lDone ? 'Completed · Tap to replay' : 'Not completed yet'}
                                        </Text>
                                      </View>
                                      <Text style={styles.chevron}>›</Text>
                                    </Pressable>
                                  )
                                })}
                              </View>
                            )}
                          </View>
                        </View>
                      )
                    })}
                  </View>
                </View>

                <View style={styles.sectionCard}>
                  <View style={styles.skillTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.overline}>STRONGEST SKILL</Text>
                      <Text style={styles.miniTitle}>
                        {completed.length
                          ? 'Explain system trade-offs'
                          : 'Start your first scenario'}
                      </Text>
                    </View>
                    <Text style={styles.skillPct}>{progressPct}%</Text>
                  </View>
                  <View style={styles.skillBarTrack}>
                    <View style={[styles.skillBarFill, { width: `${progressPct}%` }]} />
                  </View>
                  <Text style={[styles.miniSub, { marginTop: 8 }]}>
                    {syncMessage ||
                      (completed.length === scenarioLibrary.length
                        ? 'Full learning path complete.'
                        : 'Complete scenarios to build your decision record.')}
                  </Text>
                </View>

                <Modal
                  animationType="fade"
                  onRequestClose={() => setShowUnsubscribeModal(false)}
                  transparent
                  visible={showUnsubscribeModal}
                >
                  <View style={styles.modalBackdrop}>
                    <View style={styles.modalCard}>
                      <Text style={styles.overline}>MANAGE SUBSCRIPTION</Text>
                      <Text style={styles.flowTitle}>Leave Blip Pro?</Text>
                      <Text style={styles.flowSubtitle}>
                        Your standard lessons and saved progress stay available. The matched
                        advanced labs will lock when you unsubscribe.
                      </Text>
                      <Pressable
                        disabled={isSyncing}
                        onPress={async () => {
                          if (await handleUnsubscribe()) setShowUnsubscribeModal(false)
                        }}
                        style={styles.secondaryBtn}
                      >
                        <Text style={styles.btnText}>Unsubscribe from Blip Pro</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => setShowUnsubscribeModal(false)}
                        style={styles.ghostBtn}
                      >
                        <Text style={styles.ghostBtnText}>Keep Blip Pro</Text>
                      </Pressable>
                    </View>
                  </View>
                </Modal>
              </ScrollView>
            )
          })()}

          {/* Bottom Tab Bar */}
          <View style={styles.bottomNav}>
            {(
              [
                { name: 'Practice', icon: '🎯' },
                { name: 'Learn', icon: '📖' },
                { name: 'Explore', icon: '🧭' },
                { name: 'Profile', icon: '👤' },
              ] as const
            ).map((t) => {
              const active = tab === t.name
              return (
                <Pressable key={t.name} onPress={() => setTab(t.name)} style={styles.navBtn}>
                  <Text style={{ fontSize: 16, opacity: active ? 1 : 0.6 }}>{t.icon}</Text>
                  <Text style={[styles.navText, active && styles.navTextActive]}>{t.name}</Text>
                </Pressable>
              )
            })}
          </View>
        </>
      )}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  screenShell: { flex: 1, backgroundColor: '#0d0b13' },
  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  authContainer: { flex: 1, justifyContent: 'center', padding: 22, gap: 10 },
  authInput: {
    backgroundColor: '#17141e',
    borderColor: '#4a3d5c',
    borderWidth: 1,
    borderRadius: 15,
    color: '#f8f7ff',
    paddingHorizontal: 15,
    paddingVertical: 14,
    fontSize: 16,
  },
  tabScroll: { padding: 18, paddingBottom: 96, gap: 12 },
  flowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#211c2b',
    backgroundColor: '#0d0b13',
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#332d3f',
    backgroundColor: '#17141e',
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconBtnText: { color: '#f8f7ff', fontSize: 16, fontWeight: '700' },
  progressTrack: {
    flex: 1,
    height: 5,
    borderRadius: 8,
    backgroundColor: '#211c2b',
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: '#8957f5' },
  stepCount: { color: '#a39eaf', fontSize: 10, fontWeight: '800' },
  flowScroll: { padding: 18, paddingBottom: 60, gap: 12 },
  completionContainer: { padding: 20, paddingBottom: 60, gap: 14 },

  pageHeading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  brandLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  brandMark: {
    width: 21,
    height: 21,
    borderRadius: 7,
    backgroundColor: '#8957f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  brandMarkText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  brandName: { color: '#f8f7ff', fontSize: 13, fontWeight: '800' },
  brandDot: { color: '#5d5668', fontSize: 10 },
  brandEyebrow: { color: '#777181', fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  pageTitle: { color: '#f8f7ff', fontSize: 30, fontWeight: '800', marginTop: 3 },
  streakPill: {
    height: 34,
    paddingHorizontal: 11,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: '#493c55',
    backgroundColor: '#17141e',
    justifyContent: 'center',
  },
  streakText: { color: '#ffbd72', fontWeight: '800', fontSize: 13 },

  overline: { color: '#ad8aff', fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  centeredText: { textAlign: 'center' },
  flowTitle: { color: '#f8f7ff', fontSize: 25, fontWeight: '800', lineHeight: 30 },
  flowSubtitle: { color: '#a39eaf', fontSize: 14, lineHeight: 20 },
  cardTitle: { color: '#f8f7ff', fontSize: 21, fontWeight: '800', marginTop: 4 },
  cardBody: { color: '#a39eaf', fontSize: 13, lineHeight: 19, marginTop: 4 },
  cardHeadingSmall: { color: '#f8f7ff', fontSize: 14, fontWeight: '800', marginTop: 3 },
  cardBodySmall: { color: '#a39eaf', fontSize: 11, lineHeight: 16, marginTop: 2 },

  primaryBtn: {
    minHeight: 48,
    borderRadius: 15,
    backgroundColor: '#8957f5',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginTop: 6,
  },
  secondaryBtn: {
    minHeight: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#544565',
    backgroundColor: '#2a2334',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 14,
    marginTop: 6,
  },
  ghostBtn: {
    minHeight: 42,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 4,
  },
  ghostBtnText: { color: '#a39eaf', fontWeight: '700', fontSize: 13 },
  btnText: { color: '#ffffff', fontWeight: '800', fontSize: 14 },
  btnDisabled: { opacity: 0.4 },

  // Microchip Mascot
  mascotWrap: { alignItems: 'center', justifyContent: 'center' },
  pinsRow: { flexDirection: 'row', gap: 7 },
  pinVertical: { width: 4, height: 8, borderRadius: 2, backgroundColor: '#c8ced8' },
  chipMiddleRow: { flexDirection: 'row', alignItems: 'center' },
  pinsCol: { gap: 7 },
  pinHorizontal: { width: 8, height: 4, borderRadius: 2, backgroundColor: '#c8ced8' },
  chipBody: {
    width: 60,
    height: 60,
    borderRadius: 15,
    backgroundColor: '#33244d',
    borderWidth: 2.5,
    borderColor: '#b994ff',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  chipDie: {
    width: 42,
    height: 42,
    borderRadius: 11,
    backgroundColor: '#171524',
    borderWidth: 2,
    borderColor: '#7153a8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  chipVisor: {
    width: 32,
    height: 22,
    borderRadius: 9,
    backgroundColor: '#10131c',
    borderWidth: 1.5,
    borderColor: '#3d5965',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 3,
  },
  chipEyesRow: { flexDirection: 'row', gap: 8 },
  chipEyeGlow: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#80f4cf' },
  chipSmile: {
    width: 12,
    height: 4,
    borderBottomWidth: 2,
    borderBottomColor: '#80f4cf',
    borderRadius: 4,
  },
  chipSpark: { position: 'absolute', top: 2, right: 4, color: '#ffcf87', fontSize: 10 },

  // Cards & Diagrams
  resumeCard: {
    padding: 18,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#5b4182',
    backgroundColor: '#1e182b',
    gap: 8,
  },
  resumeTop: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#6fe4b3' },
  statusText: { color: '#6fe4b3', fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  diffBadge: {
    marginLeft: 'auto',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#302741',
  },
  diffBadgeText: { color: '#c8b5ed', fontSize: 9, fontWeight: '800' },
  scenarioArt: {
    marginVertical: 8,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#3a3048',
    backgroundColor: '#131019',
    alignItems: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    gap: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#332d3f',
  },
  metaItem: { color: '#aaa3b5', fontSize: 11 },

  systemMap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 4,
    paddingVertical: 6,
  },
  mapNode: {
    width: 56,
    height: 56,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#4b4257',
    backgroundColor: '#211d28',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  mapNodeActive: { borderColor: '#7654ad', backgroundColor: '#32234c' },
  mapNodeHot: { borderColor: '#804151', backgroundColor: '#301920' },
  mapNodeIcon: { fontSize: 16 },
  mapNodeText: { color: '#bdb2c9', fontSize: 8, fontWeight: '800', marginTop: 2 },
  mapDots: { color: '#6d5a82', fontSize: 10, letterSpacing: 1 },
  hotBadge: {
    position: 'absolute',
    top: -6,
    right: -4,
    backgroundColor: '#6f2f40',
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 8,
  },
  hotBadgeText: { color: '#ffd3da', fontSize: 7, fontWeight: '800' },

  twoPathCard: {
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#493b5c',
    backgroundColor: '#121018',
    gap: 8,
  },
  twoPathHeading: { color: '#f8f7ff', fontSize: 13, fontWeight: '800' },
  laneBox: {
    padding: 11,
    borderRadius: 14,
    borderWidth: 1,
    backgroundColor: '#17141e',
    gap: 6,
  },
  laneBrowse: { borderColor: '#4f3c71' },
  laneCheckout: { borderColor: '#35634f', backgroundColor: '#14231d' },
  laneTitlePurple: { color: '#ad8aff', fontSize: 10, fontWeight: '800' },
  laneTitleMint: { color: '#6fe4b3', fontSize: 10, fontWeight: '800' },
  laneFlowRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 5 },
  lanePill: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#403949',
    backgroundColor: '#211d28',
  },
  lanePillCache: { borderColor: '#7654ad', backgroundColor: '#32234c' },
  lanePillSource: { borderColor: '#3f7b60', backgroundColor: '#1d3a2d' },
  lanePillText: { color: '#d8d2df', fontSize: 9, fontWeight: '700' },
  laneArrow: { color: '#777181', fontSize: 12 },
  laneNote: { color: '#a39eaf', fontSize: 10, lineHeight: 14 },

  coachNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#443553',
    backgroundColor: '#1a1523',
  },
  coachTitle: { color: '#d7c7f7', fontSize: 12, fontWeight: '800' },
  coachBody: { color: '#a39eaf', fontSize: 11, lineHeight: 15, marginTop: 2 },

  metricGrid: { flexDirection: 'row', gap: 8 },
  metricBox: {
    flex: 1,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#332d3f',
    backgroundColor: '#17141e',
    alignItems: 'center',
  },
  metricDanger: { borderColor: '#673846', backgroundColor: '#24171d' },
  metricVal: { color: '#f8f7ff', fontSize: 18, fontWeight: '800' },
  metricLbl: { color: '#a39eaf', fontSize: 9, marginTop: 2 },

  taskCard: {
    padding: 15,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#51406e',
    backgroundColor: '#1f172c',
    gap: 4,
  },
  taskCardTitle: { color: '#f8f7ff', fontSize: 13, fontWeight: '800' },
  taskCardBody: { color: '#a39eaf', fontSize: 12, lineHeight: 17 },

  fieldLabel: { color: '#777181', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  textArea: {
    minHeight: 110,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#4a3d5c',
    backgroundColor: '#17141e',
    color: '#f8f7ff',
    fontSize: 15,
    textAlignVertical: 'top',
  },
  textAreaTall: { minHeight: 160 },
  charCount: { color: '#777181', fontSize: 10, textAlign: 'right', marginTop: -6 },
  privacyNote: { color: '#6fe4b3', fontSize: 11 },

  recallCard: {
    padding: 15,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#51406e',
    backgroundColor: '#1f172c',
    gap: 8,
  },
  recallTop: { color: '#ad8aff', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  recallFoot: { color: '#777181', fontSize: 10 },
  lockedPlan: {
    padding: 13,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#365849',
    backgroundColor: '#14231d',
    gap: 4,
  },
  lockedPlanLabel: { color: '#6fe4b3', fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  lockedPlanText: { color: '#b9c9c0', fontSize: 12, fontStyle: 'italic' },

  choiceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#41384d',
    backgroundColor: '#17141e',
  },
  choiceCardSelected: { borderColor: '#ad8aff', backgroundColor: '#271c3a' },
  choiceCopy: { flex: 1, gap: 3 },
  choiceTitle: { color: '#f8f7ff', fontSize: 14, fontWeight: '800', flex: 1 },
  choiceDesc: { color: '#a39eaf', fontSize: 11, lineHeight: 15 },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#61586b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#ad8aff' },
  previewBox: {
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#332d3f',
    backgroundColor: '#111017',
    gap: 8,
  },

  selectedChip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 13,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#4e3b68',
    backgroundColor: '#20182d',
  },
  selectedChipTitle: { color: '#f8f7ff', fontSize: 14, fontWeight: '800', marginTop: 2 },

  outcomeRow: { flexDirection: 'row', gap: 8 },
  outcomeBox: {
    flex: 1,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#365849',
    backgroundColor: '#14231d',
    gap: 4,
  },
  outcomeLabel: { color: '#729b88', fontSize: 8, fontWeight: '800', letterSpacing: 1 },
  outcomeVal: { color: '#6fe4b3', fontSize: 13, fontWeight: '800' },
  coachFeedback: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 13,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: '#4c3967',
    backgroundColor: '#21182d',
  },
  coachFeedbackBody: { color: '#c0b4ce', fontSize: 12, lineHeight: 17, marginTop: 3 },
  answerReveal: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#5b466f',
    backgroundColor: '#1d1727',
  },
  adaptiveNote: {
    padding: 13,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#4d3d63',
    backgroundColor: '#1c1726',
    gap: 4,
  },

  constraintCard: {
    padding: 15,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: '#966034',
    backgroundColor: '#2b1d12',
    gap: 5,
  },
  constraintTag: { color: '#ffbd72', fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  constraintTitle: { color: '#f8f7ff', fontSize: 15, fontWeight: '800' },
  constraintBody: { color: '#c5ae98', fontSize: 12, lineHeight: 17 },

  hintDrawer: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#43364f',
    backgroundColor: '#19151f',
    overflow: 'hidden',
  },
  hintHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    minHeight: 42,
  },
  hintHeaderText: { color: '#a39eaf', fontSize: 11, fontWeight: '700' },
  hintChevron: { color: '#a39eaf', fontSize: 13 },
  hintBody: {
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: '#332d3f',
    gap: 4,
  },
  hintTitle: { color: '#f8f7ff', fontSize: 11, fontWeight: '700' },
  hintItem: { color: '#a39eaf', fontSize: 11, lineHeight: 16 },

  checkpointCard: {
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#332d3f',
    backgroundColor: '#17141e',
  },
  checkpointPrompt: { color: '#f8f7ff', fontSize: 13, fontWeight: '700' },
  checkpointOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#332d3f',
    backgroundColor: '#211c2b',
  },
  checkpointOptionSelected: { borderColor: '#ad8aff', backgroundColor: '#29203e' },
  checkpointOptionText: { color: '#a39eaf', fontSize: 12, flex: 1 },

  adaptiveFeedback: {
    padding: 13,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#7d5632',
    backgroundColor: '#2b1f14',
  },
  adaptiveFeedbackCorrect: { borderColor: '#3c765c', backgroundColor: '#15291f' },
  adaptiveFeedbackText: { color: '#d0bda6', fontSize: 12, lineHeight: 17 },

  sessionBanner: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#4e3b68',
    backgroundColor: '#20182d',
    gap: 3,
  },
  sessionBannerTitle: { color: '#f8f7ff', fontSize: 12, fontWeight: '800' },
  sessionBannerText: { color: '#a39eaf', fontSize: 11 },
  saveErrorBox: {
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#7d5632',
    backgroundColor: '#2b1f14',
  },
  saveErrorText: { color: '#ffbd72', fontSize: 12 },

  // Completion Screen
  completionMark: {
    width: 64,
    height: 64,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#61c99c',
    backgroundColor: '#17372a',
    alignSelf: 'center',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
  },
  completionCheck: { color: '#6fe4b3', fontSize: 28, fontWeight: '800' },
  summaryCard: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#43404b',
    backgroundColor: '#17141e',
    overflow: 'hidden',
  },
  summaryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    padding: 13,
    borderBottomWidth: 1,
    borderBottomColor: '#332d3f',
  },
  summaryTopLabel: { color: '#777181', fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  summaryXp: { color: '#6fe4b3', fontSize: 10, fontWeight: '800' },
  badgeBanner: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#365849',
    backgroundColor: '#14231d',
  },
  badgeBannerText: { color: '#6fe4b3', fontSize: 11, fontWeight: '800' },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#332d3f',
  },
  summaryRowKey: { color: '#a39eaf', fontSize: 12 },
  summaryRowVal: { color: '#f8f7ff', fontSize: 12, fontWeight: '700' },
  accordionItem: { borderBottomWidth: 1, borderBottomColor: '#332d3f' },
  accordionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  accordionTitle: { color: '#f8f7ff', fontSize: 12, fontWeight: '700' },
  accordionChevron: { color: '#a39eaf', fontSize: 13 },
  accordionBody: {
    paddingHorizontal: 14,
    paddingBottom: 12,
    color: '#a39eaf',
    fontSize: 12,
    fontStyle: 'italic',
    lineHeight: 17,
  },
  exportCard: {
    padding: 15,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#493b5c',
    backgroundColor: '#1b1722',
    gap: 8,
  },
  exportRow: { flexDirection: 'row', gap: 8 },
  advancedNextCard: {
    padding: 15,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#6a4a9b',
    backgroundColor: '#261b39',
    gap: 6,
  },

  // Lists, Learn, Explore, Profile
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 4,
  },
  sectionHeaderText: { color: '#777181', fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  helperIntro: { color: '#a39eaf', fontSize: 11, lineHeight: 16 },
  miniRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#332d3f',
    backgroundColor: '#17141e',
  },
  miniIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#29203e',
    justifyContent: 'center',
    alignItems: 'center',
  },
  miniTitle: { color: '#f8f7ff', fontSize: 13, fontWeight: '700' },
  miniSub: { color: '#a39eaf', fontSize: 11, marginTop: 2 },
  chevron: { color: '#a39eaf', fontSize: 18, fontWeight: '700' },

  learningHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 18,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#614596',
    backgroundColor: '#2b1e44',
  },
  learnCategoryBox: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#332d3f',
    backgroundColor: '#17141e',
    overflow: 'hidden',
  },
  learnCategoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
  },
  catProgressBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: '#292331',
  },
  catProgressText: { color: '#a39eaf', fontSize: 10, fontWeight: '800' },
  learnCategoryBody: {
    padding: 10,
    borderTopWidth: 1,
    borderTopColor: '#332d3f',
    backgroundColor: '#121018',
    gap: 10,
  },
  lessonPairBox: {
    padding: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#302a39',
    backgroundColor: '#17141e',
    gap: 6,
  },
  conceptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 12,
  },
  conceptRowDone: { borderColor: '#365849', backgroundColor: '#14231d' },
  conceptDesc: { color: '#a39eaf', fontSize: 11, lineHeight: 15, marginTop: 3 },
  recPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: '#3c2b58',
  },
  recPillText: { color: '#cdb2ff', fontSize: 9, fontWeight: '800' },
  proRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#5a4475',
    backgroundColor: '#21182f',
  },
  proLockBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#3b2859',
    justifyContent: 'center',
    alignItems: 'center',
  },
  proLockBoxActive: { backgroundColor: '#f3a72f' },
  proLockText: { color: '#d0b7ff', fontSize: 10, fontWeight: '900' },
  proOverline: { color: '#ffbd72', fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },

  searchInput: {
    height: 50,
    paddingHorizontal: 15,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#403849',
    backgroundColor: '#17141e',
    color: '#f8f7ff',
    fontSize: 14,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#332d3f',
  },
  filterPillActive: { borderColor: '#684a99', backgroundColor: '#332448' },
  filterPillText: { color: '#a39eaf', fontSize: 11, fontWeight: '700' },
  suggestionCard: {
    marginTop: 12,
    padding: 15,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#4d3d63',
    backgroundColor: '#1d1627',
    gap: 8,
  },
  suggestCatWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginVertical: 4 },
  communityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#332d3f',
    backgroundColor: '#17141e',
  },
  underReviewTag: { color: '#a39eaf', fontSize: 8, fontWeight: '800', marginTop: 4 },
  upvoteBtn: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#4e3b68',
    backgroundColor: '#29203e',
  },
  upvoteText: { color: '#ad8aff', fontSize: 12, fontWeight: '800' },

  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#4d3a64',
    backgroundColor: '#21182f',
  },
  proPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 10,
    backgroundColor: '#ffbd72',
  },
  proPillText: { color: '#211305', fontSize: 8, fontWeight: '900' },
  upgradeCard: {
    padding: 14,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: '#654991',
    backgroundColor: '#251a34',
    gap: 6,
  },
  statsGrid: { flexDirection: 'row', gap: 8 },
  statBox: {
    flex: 1,
    padding: 14,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#332d3f',
    backgroundColor: '#17141e',
    alignItems: 'center',
  },
  statVal: { color: '#f8f7ff', fontSize: 20, fontWeight: '800' },
  statLbl: { color: '#a39eaf', fontSize: 9, marginTop: 2 },
  followUpCard: {
    padding: 15,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#4e3b68',
    backgroundColor: '#20182d',
    gap: 6,
  },
  sectionCard: {
    padding: 15,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#332d3f',
    backgroundColor: '#17141e',
  },
  pathItemRow: { flexDirection: 'row', gap: 10 },
  pathRailCol: { alignItems: 'center', width: 28 },
  pathNode: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#4b4257',
    backgroundColor: '#211c2b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pathNodeStarted: { borderColor: '#7654ad', backgroundColor: '#32234c' },
  pathNodeDone: { borderColor: '#3f7b60', backgroundColor: '#17372a' },
  pathNodeText: { color: '#a39eaf', fontSize: 11, fontWeight: '800' },
  pathLine: { width: 2, flex: 1, backgroundColor: '#332d3f', marginTop: 4 },
  pathCard: {
    flex: 1,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#332d3f',
    backgroundColor: '#121018',
    overflow: 'hidden',
  },
  catBarTrack: { height: 4, backgroundColor: '#211c2b' },
  catBarFill: { height: '100%', backgroundColor: '#8957f5' },
  pathCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
  },
  pathDrawer: {
    padding: 10,
    borderTopWidth: 1,
    borderTopColor: '#332d3f',
    gap: 6,
  },
  pathLessonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#332d3f',
    backgroundColor: '#17141e',
  },
  skillTop: { flexDirection: 'row', alignItems: 'center' },
  skillPct: { color: '#6fe4b3', fontSize: 19, fontWeight: '800' },
  skillBarTrack: {
    height: 6,
    borderRadius: 6,
    backgroundColor: '#2d2834',
    marginTop: 10,
    overflow: 'hidden',
  },
  skillBarFill: { height: '100%', backgroundColor: '#6fe4b3' },

  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(8,7,12,0.88)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    padding: 20,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#6a4a9b',
    backgroundColor: '#20182f',
    gap: 8,
  },
  bulletLine: { color: '#a39eaf', fontSize: 12, lineHeight: 18 },
  errorText: { color: '#ff8195', fontSize: 12 },

  bottomNav: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#262130',
    backgroundColor: '#120f19',
    paddingVertical: 10,
  },
  navBtn: { flex: 1, alignItems: 'center', gap: 3 },
  navText: { color: '#777181', fontSize: 10, fontWeight: '700' },
  navTextActive: { color: '#ad8aff' },
})