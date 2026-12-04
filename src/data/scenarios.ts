export const scenarioIds = [
  'cache',
  'load-balancing',
  'queues',
  'rate-limiting',
  'cdn',
  'database-replication',
  'database-sharding',
  'api-gateway',
  'circuit-breaker',
  'service-discovery',
  'consistent-hashing',
  'event-driven-architecture',
  'leader-election',
  'backpressure',
] as const

export type FreeScenarioId = (typeof scenarioIds)[number]

export const premiumScenarioIds = [
  'cache-deep-dive',
  'load-balancing-pro',
  'queues-pro',
  'rate-limiting-pro',
  'cdn-pro',
  'multi-region-lab',
  'database-sharding-pro',
  'api-gateway-pro',
  'circuit-breaker-pro',
  'service-discovery-pro',
  'consistent-hashing-pro',
  'event-driven-architecture-pro',
  'leader-election-pro',
  'backpressure-pro',
] as const

export type PremiumScenarioId = (typeof premiumScenarioIds)[number]
export type ScenarioId = FreeScenarioId | PremiumScenarioId
export const allScenarioIds = [...scenarioIds, ...premiumScenarioIds] as const

export type IconName = string

export type ScenarioOption = {
  id: string
  title: string
  description: string
  icon: IconName
}

export type ScenarioTask = {
  title: string
  scenario: string
  task: string
  metrics: string[][]
}

export type ScenarioQuestion = {
  id: string
  prompt: string
  options: {
    id: string
    label: string
  }[]
  correct: string
}

export type ConceptScenarioConfig = {
  id: Exclude<ScenarioId, 'cache'>
  isPremium?: boolean
  title: string
  category: string
  concept: string
  time: string
  icon: IconName
  scenario: string
  task: string
  metrics: string[][]
  options: ScenarioOption[]
  correctChoice: string
  likelyEffect: string
  primaryRisk: string
  correctFeedback: string
  wrongFeedback: string
  constraintTitle: string
  constraintBody: string
  revisionPrompt: string
  revisionPlaceholder: string
  hints: string[]
  baseline: ScenarioTask
  checkpoint: ScenarioQuestion[]
  foundation: {
    prompt: string
    options: ScenarioOption[]
    correctChoice: string
    feedback: string
  }
  stretch: {
    title: string
    prompt: string
    placeholder: string
  }
  transfer: ScenarioTask
}

type ScenarioSeed = Omit<ConceptScenarioConfig, 'checkpoint' | 'foundation'> & {
  checks: [ScenarioQuestion, ScenarioQuestion]
  foundationPrompt: string
  foundationFeedback: string
}

function expandScenario(seed: ScenarioSeed): ConceptScenarioConfig {
  const { checks, foundationFeedback, foundationPrompt, ...scenario } = seed
  return {
    ...scenario,
    checkpoint: checks,
    foundation: {
      prompt: foundationPrompt,
      options: scenario.options,
      correctChoice: scenario.correctChoice,
      feedback: foundationFeedback,
    },
  }
}

export const conceptScenarios: Record<
  Exclude<FreeScenarioId, 'cache'> | 'multi-region-lab' | 'cache-deep-dive',
  ConceptScenarioConfig
> = {
  'load-balancing': {
    id: 'load-balancing',
    title: 'Checkout traffic overwhelms one server',
    category: 'Scalability',
    concept: 'Load balancing',
    time: '10 min',
    icon: 'server',
    scenario:
      'TicketBox runs checkout on one application server. A popular presale sends 4,800 requests per minute to that server, response times climb past six seconds, and CPU is nearly saturated.',
    task: 'Keep checkout responsive as traffic grows. Requests should reach healthy application instances without changing the checkout API.',
    metrics: [
      ['4.8K', 'requests / min'],
      ['6.4s', 'p95 latency'],
      ['96%', 'server CPU'],
    ],
    options: [
      {
        id: 'load-balancer',
        title: 'Add a load balancer',
        description: 'Distribute requests across multiple checkout instances.',
        icon: 'server',
      },
      {
        id: 'bigger-server',
        title: 'Use one larger server',
        description: 'Give the existing instance more CPU and memory.',
        icon: 'database',
      },
      {
        id: 'queue',
        title: 'Queue every checkout request',
        description: 'Process customer checkout requests asynchronously.',
        icon: 'queue',
      },
    ],
    correctChoice: 'load-balancer',
    likelyEffect: 'Traffic spreads across instances',
    primaryRisk: 'Unhealthy instances receive traffic',
    correctFeedback:
      'A load balancer removes the single application-server bottleneck and lets TicketBox add capacity horizontally. It still needs a reliable way to stop routing requests to unhealthy instances.',
    wrongFeedback:
      'This may change capacity, but it does not provide a resilient way to spread live checkout requests across multiple healthy instances. A load balancer directly manages that request distribution.',
    constraintTitle: 'One checkout instance starts returning errors.',
    constraintBody:
      'Traffic must move away from the failed instance automatically. Customers should not need to retry until they happen to reach a healthy server.',
    revisionPrompt:
      'Revise the design so the load balancer can detect failure and route only to healthy checkout instances.',
    revisionPlaceholder:
      'The load balancer would check instance health by… When an instance fails…',
    hints: ['Health checks', 'Removal from rotation'],
    baseline: {
      title: 'Scale a video-processing API',
      scenario:
        'ClipForge sends every upload to one processing server. Event traffic triples, CPU reaches 94%, and uploads begin timing out.',
      task: 'Reduce the single-server bottleneck without changing the upload endpoint. Explain one component choice and its trade-off.',
      metrics: [
        ['3.2K', 'uploads / min'],
        ['9.1s', 'p95 latency'],
        ['94%', 'server CPU'],
      ],
    },
    checkpoint: [
      {
        id: 'distribution',
        prompt: 'What is the load balancer’s main job?',
        options: [
          { id: 'spread', label: 'Spread requests across healthy instances' },
          { id: 'store', label: 'Store checkout records permanently' },
          { id: 'async', label: 'Turn every checkout into background work' },
        ],
        correct: 'spread',
      },
      {
        id: 'failure',
        prompt: 'What should happen after an instance fails its health check?',
        options: [
          { id: 'remove', label: 'Stop sending it new requests' },
          { id: 'restart', label: 'Restart every healthy instance' },
          { id: 'ignore', label: 'Keep routing until users report errors' },
        ],
        correct: 'remove',
      },
    ],
    foundation: {
      prompt:
        'Three web servers are healthy, but all traffic reaches server one. Which component should sit in front of them?',
      options: [
        {
          id: 'load-balancer',
          title: 'Load balancer',
          description: 'Route each request to an available server.',
          icon: 'server',
        },
        {
          id: 'queue',
          title: 'Message queue',
          description: 'Store asynchronous jobs for workers.',
          icon: 'queue',
        },
        {
          id: 'cache',
          title: 'Cache',
          description: 'Reuse previously computed responses.',
          icon: 'cache',
        },
      ],
      correctChoice: 'load-balancer',
      feedback:
        'A load balancer spreads live requests and can use health checks to avoid failed instances.',
    },
    stretch: {
      title: 'Preserve checkout sessions',
      prompt:
        'TicketBox stores each cart session in local server memory. Explain what breaks when the next request reaches a different instance, and redesign session storage.',
      placeholder: 'Local sessions fail because… I would move session state to…',
    },
    transfer: {
      title: 'Appointment release traffic',
      scenario:
        'A clinic runs twelve API instances, but DNS sends nearly all booking requests to two of them while the others sit idle.',
      task: 'Design the request-distribution path, explain how failed instances are handled, and name one trade-off.',
      metrics: [
        ['9K', 'requests / min'],
        ['12', 'API instances'],
        ['2', 'overloaded'],
      ],
    },
  },
  queues: {
    id: 'queues',
    title: 'A payment worker fails mid-job',
    category: 'Resilience',
    concept: 'Queues & retries',
    time: '12 min',
    icon: 'queue',
    scenario:
      'MealDash confirms an order, then synchronously asks one worker to create the receipt and notify the restaurant. When that worker crashes, the API times out and the follow-up work is lost.',
    task: 'Let the order API respond quickly while making sure confirmed orders are processed after temporary worker failures.',
    metrics: [
      ['1.2K', 'orders / min'],
      ['18s', 'timeout'],
      ['3.1%', 'jobs lost'],
    ],
    options: [
      {
        id: 'queue',
        title: 'Add a durable queue',
        description: 'Store follow-up jobs until a worker completes them.',
        icon: 'queue',
      },
      {
        id: 'cache',
        title: 'Add a cache',
        description: 'Keep recent order responses in fast memory.',
        icon: 'cache',
      },
      {
        id: 'replica',
        title: 'Add a read replica',
        description: 'Serve order-history reads from a database copy.',
        icon: 'database',
      },
    ],
    correctChoice: 'queue',
    likelyEffect: 'Failed jobs can be retried',
    primaryRisk: 'A job may run more than once',
    correctFeedback:
      'A durable queue separates order confirmation from slower follow-up work. If a worker crashes before acknowledging a job, another worker can retry it—but delivery may occur more than once.',
    wrongFeedback:
      'This does not preserve unfinished follow-up work when a worker crashes. A durable queue holds each job until a worker completes and acknowledges it.',
    constraintTitle: 'A retried job sends two restaurant tickets.',
    constraintBody:
      'The queue provides at-least-once delivery, so a worker may receive the same order job again after a timeout. Duplicate processing must not create duplicate side effects.',
    revisionPrompt: 'Revise the worker so retrying the same queued job is safe.',
    revisionPlaceholder: 'Each job would include… Before creating a ticket, the worker would…',
    hints: ['Idempotency key', 'Processed-job record'],
    baseline: {
      title: 'Move image resizing off the upload path',
      scenario:
        'PhotoBoard resizes five image formats before responding. Large uploads hold connections open for 20 seconds, and a process crash loses the work.',
      task: 'Respond quickly while ensuring image jobs survive worker failures. Explain one component choice and its trade-off.',
      metrics: [
        ['20s', 'upload latency'],
        ['5', 'image sizes'],
        ['2.4%', 'jobs lost'],
      ],
    },
    checkpoint: [
      {
        id: 'ack',
        prompt: 'When should a worker acknowledge a queued job?',
        options: [
          { id: 'after', label: 'After the required work succeeds' },
          { id: 'before', label: 'Before reading the job' },
          { id: 'empty', label: 'Only when the queue is empty' },
        ],
        correct: 'after',
      },
      {
        id: 'duplicate',
        prompt: 'What makes processing a retried job safe?',
        options: [
          {
            id: 'idempotent',
            label: 'An idempotency check before side effects',
          },
          { id: 'cache', label: 'A shorter cache lifetime' },
          { id: 'replica', label: 'A read-only database replica' },
        ],
        correct: 'idempotent',
      },
    ],
    foundation: {
      prompt:
        'An email job must survive a worker restart and can run after the API responds. Where should the API place it?',
      options: [
        {
          id: 'queue',
          title: 'Durable queue',
          description: 'Hold the job until a worker completes it.',
          icon: 'queue',
        },
        {
          id: 'cache',
          title: 'Cache',
          description: 'Temporarily reuse a response.',
          icon: 'cache',
        },
        {
          id: 'replica',
          title: 'Read replica',
          description: 'Serve database reads from a copy.',
          icon: 'database',
        },
      ],
      correctChoice: 'queue',
      feedback:
        'A durable queue preserves asynchronous work and lets another worker retry an unacknowledged job.',
    },
    stretch: {
      title: 'Handle a poisoned job',
      prompt:
        'One malformed order fails every retry. Design retry limits, backoff, and a dead-letter path without silently losing the job.',
      placeholder: 'After each failure… Once the retry limit is reached… Operators would…',
    },
    transfer: {
      title: 'Generate monthly statements',
      scenario:
        'A banking API generates a PDF during the request. Generation takes 40 seconds, and deployments interrupt active jobs.',
      task: 'Design a durable asynchronous workflow, explain acknowledgement and retries, and prevent duplicate statements.',
      metrics: [
        ['40s', 'generation'],
        ['18K', 'statements / day'],
        ['1.8%', 'interrupted'],
      ],
    },
  },
  'rate-limiting': {
    id: 'rate-limiting',
    title: 'One client floods the public API',
    category: 'Security',
    concept: 'Rate limiting',
    time: '9 min',
    icon: 'shield',
    scenario:
      'SkyCast offers a public weather API. One script suddenly sends 8,000 requests per minute, consuming most server capacity and slowing requests from every other customer.',
    task: 'Protect shared capacity while allowing normal clients to keep using the API.',
    metrics: [
      ['8K', 'requests / min'],
      ['1', 'noisy client'],
      ['4.8s', 'p95 latency'],
    ],
    options: [
      {
        id: 'rate-limiter',
        title: 'Add a rate limiter',
        description: 'Enforce a request budget for each client.',
        icon: 'shield',
      },
      {
        id: 'queue',
        title: 'Queue all API requests',
        description: 'Process incoming reads asynchronously.',
        icon: 'queue',
      },
      {
        id: 'replica',
        title: 'Add a database replica',
        description: 'Move database reads onto a copy.',
        icon: 'database',
      },
    ],
    correctChoice: 'rate-limiter',
    likelyEffect: 'One client cannot consume all capacity',
    primaryRisk: 'Legitimate users may share an identity',
    correctFeedback:
      'A rate limiter protects the service before excess requests consume application capacity. The policy still needs a fair client identity and a clear response when a budget is exhausted.',
    wrongFeedback:
      'This may add capacity or delay work, but it does not stop one client from consuming an unfair share of the service. A rate limiter enforces a budget before the request reaches expensive work.',
    constraintTitle: 'A university shares one public IP address.',
    constraintBody:
      'Thousands of legitimate students appear behind the same network address. Limiting only by IP would make one active student block everyone else.',
    revisionPrompt:
      'Revise the policy so it protects SkyCast without treating every student behind the same network as one client.',
    revisionPlaceholder:
      'Authenticated requests would be limited by… Unauthenticated traffic would…',
    hints: ['API key or account', 'IP fallback'],
    baseline: {
      title: 'Protect a login endpoint',
      scenario:
        'A bot sends thousands of password attempts to SignInPro. Authentication CPU is saturated and legitimate users wait several seconds.',
      task: 'Limit abusive attempts before expensive password checks while preserving normal login traffic. Explain one trade-off.',
      metrics: [
        ['11K', 'attempts / min'],
        ['86%', 'auth CPU'],
        ['6.2s', 'p95 latency'],
      ],
    },
    checkpoint: [
      {
        id: 'location',
        prompt: 'Where should an API rate limit be enforced?',
        options: [
          { id: 'before', label: 'Before expensive application work' },
          { id: 'after', label: 'After every database write' },
          { id: 'client', label: 'Only inside the caller’s app' },
        ],
        correct: 'before',
      },
      {
        id: 'response',
        prompt: 'How should the API respond when a client exhausts its budget?',
        options: [
          { id: '429', label: 'Return a limit response with retry guidance' },
          { id: 'hang', label: 'Leave the connection open indefinitely' },
          { id: '500', label: 'Report an internal server error' },
        ],
        correct: '429',
      },
    ],
    foundation: {
      prompt:
        'One API key sends 100 times more traffic than every other key. Which control protects the shared service?',
      options: [
        {
          id: 'rate-limiter',
          title: 'Per-key rate limiter',
          description: 'Give each key a bounded request budget.',
          icon: 'shield',
        },
        {
          id: 'queue',
          title: 'Message queue',
          description: 'Delay all reads behind workers.',
          icon: 'queue',
        },
        {
          id: 'replica',
          title: 'Read replica',
          description: 'Add database read capacity.',
          icon: 'database',
        },
      ],
      correctChoice: 'rate-limiter',
      feedback:
        'A per-key rate limiter isolates noisy clients before they consume shared application capacity.',
    },
    stretch: {
      title: 'Coordinate limits across gateways',
      prompt:
        'SkyCast now runs eight API gateways. Explain why a counter on each gateway permits too much traffic and design a coordinated limit.',
      placeholder: 'Separate counters allow… I would coordinate the budget using…',
    },
    transfer: {
      title: 'Protect a partner search API',
      scenario:
        'TravelGrid gives each partner an API key. One integration bug sends 30,000 searches per minute and degrades every other partner.',
      task: 'Design a fair limiting policy, identify where it runs, and explain the response and one trade-off.',
      metrics: [
        ['30K', 'searches / min'],
        ['1', 'buggy partner'],
        ['7.4s', 'p95 latency'],
      ],
    },
  },
  'database-replication': expandScenario({
    id: 'database-replication',
    title: 'Reporting queries slow down checkout',
    category: 'Scalability',
    concept: 'Database replication',
    time: '10 min',
    icon: 'database',
    scenario:
      'LedgerLoop runs customer dashboards and checkout against one primary database. Dashboard reads now consume 70% of its capacity and checkout writes stall.',
    task: 'Separate read traffic from critical writes while defining acceptable replication lag and failure behavior.',
    metrics: [
      ['18K', 'reads / min'],
      ['1.9K', 'writes / min'],
      ['88%', 'primary CPU'],
    ],
    options: [
      {
        id: 'read-replicas',
        title: 'Add read replicas',
        description: 'Copy primary data to replicas and route tolerant reads to them.',
        icon: 'database',
      },
      {
        id: 'bigger-primary',
        title: 'Scale up the primary',
        description: 'Keep every query on one larger database host.',
        icon: 'server',
      },
      {
        id: 'queue-reads',
        title: 'Queue dashboard reads',
        description: 'Turn each interactive dashboard request into a background job.',
        icon: 'queue',
      },
    ],
    correctChoice: 'read-replicas',
    likelyEffect: 'Read load moves off the primary',
    primaryRisk: 'Replicas can return stale data',
    correctFeedback:
      'Read replicas add read capacity without moving the source of truth. Asynchronous replication introduces lag, so write-after-read paths still need the primary or an explicit freshness policy.',
    wrongFeedback:
      'This leaves read and write pressure coupled or makes interactive reads impractical. Replicas isolate tolerant reads while the primary remains authoritative for writes.',
    constraintTitle: 'Customers must see a payment they just submitted.',
    constraintBody:
      'Replication can lag by three seconds, but the payment confirmation page cannot briefly show the payment as missing.',
    revisionPrompt:
      'Revise the routing policy to provide read-your-writes behavior without sending every dashboard query to the primary.',
    revisionPlaceholder: 'After a payment write, I would route… Older dashboard reads would…',
    hints: ['Primary read after write', 'Session freshness window'],
    baseline: {
      title: 'Protect writes from analytics traffic',
      scenario:
        'A marketplace runs seller reports and order writes on one database. Morning reports saturate the host and new orders time out.',
      task: 'Design a read-scaling path and state how stale a report may be and what coordination it costs.',
      metrics: [
        ['26K', 'report reads / min'],
        ['2.4K', 'orders / min'],
        ['6.1s', 'write p95'],
      ],
    },
    checks: [
      {
        id: 'replica-role',
        prompt: 'Which traffic is the best first fit for a read replica?',
        options: [
          { id: 'tolerant', label: 'High-volume reads that tolerate brief lag' },
          { id: 'writes', label: 'All authoritative writes' },
          { id: 'locks', label: 'Transactions requiring the newest locked row' },
        ],
        correct: 'tolerant',
      },
      {
        id: 'lag',
        prompt: 'What causes a just-written record to be absent on a replica?',
        options: [
          { id: 'replication-lag', label: 'The replica has not replayed the write yet' },
          { id: 'load-balancer', label: 'The HTTP load balancer cached the row' },
          { id: 'shard', label: 'The row always moved to another shard' },
        ],
        correct: 'replication-lag',
      },
    ],
    foundationPrompt:
      'A read-heavy reporting screen slows critical writes. Which component adds read capacity while keeping one write authority?',
    foundationFeedback:
      'Read replicas absorb tolerant reads while the primary stays authoritative for writes.',
    stretch: {
      title: 'Fail over without losing acknowledged writes',
      prompt:
        'The primary fails while a replica is behind. Describe promotion, client rerouting, and how you handle potentially missing acknowledged writes.',
      placeholder: 'Before promoting a replica… Clients would discover… To reconcile writes…',
    },
    transfer: {
      title: 'Scale product reviews',
      scenario:
        'ShopWave serves millions of review reads while moderation writes arrive continuously. Review pages may be 10 seconds stale, but moderators must see their own edits.',
      task: 'Design replica routing, freshness behavior, and failover. Name one coordination cost.',
      metrics: [
        ['42K', 'reads / min'],
        ['320', 'writes / min'],
        ['10s', 'staleness budget'],
      ],
    },
  }),
  'database-sharding': expandScenario({
    id: 'database-sharding',
    title: 'One database can no longer hold every tenant',
    category: 'Scalability',
    concept: 'Database sharding',
    time: '11 min',
    icon: 'database',
    scenario:
      'MetricNest stores every tenant in one database. Storage is nearly full, indexes no longer fit in memory, and the largest tenant drives a third of traffic.',
    task: 'Partition tenants across databases while preserving predictable routing and limiting cross-shard coordination.',
    metrics: [
      ['9.4TB', 'active data'],
      ['91%', 'storage used'],
      ['34%', 'largest tenant traffic'],
    ],
    options: [
      {
        id: 'tenant-shards',
        title: 'Shard by tenant ID',
        description: 'Route each tenant to one database partition.',
        icon: 'database',
      },
      {
        id: 'read-replicas',
        title: 'Add read replicas only',
        description: 'Copy the full dataset to more databases.',
        icon: 'server',
      },
      {
        id: 'long-cache',
        title: 'Cache all tenant data for a day',
        description: 'Avoid database reads with long-lived cached responses.',
        icon: 'cache',
      },
    ],
    correctChoice: 'tenant-shards',
    likelyEffect: 'Storage and traffic split across databases',
    primaryRisk: 'Hot tenants and cross-shard queries',
    correctFeedback:
      'A stable tenant key keeps most work inside one shard and lets storage scale horizontally. The design must plan for skew, shard mapping, and operations that span tenants.',
    wrongFeedback:
      'This does not partition the growing source-of-truth dataset. Sharding assigns disjoint records to database partitions and routes requests by a stable key.',
    constraintTitle: 'The largest tenant outgrows its shard.',
    constraintBody:
      'One tenant now consumes 70% of a shard. Moving it must not require every application instance to deploy a new hardcoded map.',
    revisionPrompt:
      'Revise routing and rebalancing so the hot tenant can move safely while reads and writes continue.',
    revisionPlaceholder: 'A shard map would live… During the tenant move, writes would…',
    hints: ['Shard directory', 'Dual-read or controlled cutover'],
    baseline: {
      title: 'Partition a growing message archive',
      scenario:
        'A collaboration app has 12 TB of messages in one database. Most requests stay within one workspace, but exports span all workspaces.',
      task: 'Choose a shard key, explain request routing, and account for skew and cross-shard exports.',
      metrics: [
        ['12TB', 'messages'],
        ['45K', 'requests / min'],
        ['3%', 'cross-workspace'],
      ],
    },
    checks: [
      {
        id: 'key',
        prompt: 'What makes a useful shard key?',
        options: [
          { id: 'local-balanced', label: 'It keeps common work local and distributes load' },
          { id: 'random-every-time', label: 'It changes randomly on every request' },
          { id: 'timestamp-only', label: 'It sends all current writes to one partition' },
        ],
        correct: 'local-balanced',
      },
      {
        id: 'cross-shard',
        prompt: 'Why are cross-shard transactions expensive?',
        options: [
          { id: 'coordination', label: 'Multiple databases must coordinate one outcome' },
          { id: 'compression', label: 'Rows cannot be compressed' },
          { id: 'dns', label: 'DNS cannot resolve database names' },
        ],
        correct: 'coordination',
      },
    ],
    foundationPrompt:
      'A dataset exceeds one database and requests are naturally grouped by tenant. Which design partitions the source of truth?',
    foundationFeedback:
      'Tenant sharding divides both data and load while preserving locality for common operations.',
    stretch: {
      title: 'Reshard without downtime',
      prompt:
        'Design the migration of a tenant between shards, including write ownership, validation, cutover, and rollback.',
      placeholder: 'During copying, the authoritative writer would… Before cutover I would verify…',
    },
    transfer: {
      title: 'Shard a multiplayer world',
      scenario:
        'RealmRun stores player state for 80 million players. Most actions involve one player, while guild operations can touch members in many regions.',
      task: 'Choose a shard key and routing strategy, then handle hot players and one cross-shard guild operation.',
      metrics: [
        ['80M', 'players'],
        ['120K', 'writes / sec'],
        ['4%', 'guild operations'],
      ],
    },
  }),
  'api-gateway': expandScenario({
    id: 'api-gateway',
    title: 'Mobile clients call twelve services directly',
    category: 'Security',
    concept: 'API gateway',
    time: '10 min',
    icon: 'shield',
    scenario:
      'ParcelPath mobile apps call twelve internal services directly. Authentication, request formats, and rate limits differ, and every service is exposed publicly.',
    task: 'Create one controlled API entry point without turning it into an opaque business-logic bottleneck.',
    metrics: [
      ['12', 'public services'],
      ['4', 'auth patterns'],
      ['2.8s', 'screen p95'],
    ],
    options: [
      {
        id: 'gateway',
        title: 'Add an API gateway',
        description: 'Centralize edge authentication, routing, and request policy.',
        icon: 'shield',
      },
      {
        id: 'shared-database',
        title: 'Share one service database',
        description: 'Let clients query a common database endpoint.',
        icon: 'database',
      },
      {
        id: 'queue',
        title: 'Queue every mobile request',
        description: 'Process all interactive calls asynchronously.',
        icon: 'queue',
      },
    ],
    correctChoice: 'gateway',
    likelyEffect: 'Clients use one governed entry point',
    primaryRisk: 'The gateway becomes a bottleneck',
    correctFeedback:
      'A gateway gives clients a stable edge and centralizes cross-cutting policy such as authentication, quotas, and routing. Business rules should remain in services, and the gateway itself must scale and fail safely.',
    wrongFeedback:
      'This does not provide a governed boundary for public service calls. An API gateway standardizes edge policy and routes requests to private services.',
    constraintTitle: 'A gateway release breaks checkout routing.',
    constraintBody:
      'Every mobile request passes through the gateway, so one bad configuration can affect the whole product.',
    revisionPrompt:
      'Revise deployment and availability so gateway changes can be tested, rolled back, and served across failures.',
    revisionPlaceholder:
      'Gateway instances would run… Configuration would roll out… Health checks would…',
    hints: ['Multiple stateless instances', 'Canary configuration'],
    baseline: {
      title: 'Unify a partner API edge',
      scenario:
        'Partners integrate separately with billing, orders, and support services. Each service implements authentication and versioning differently.',
      task: 'Design a common entry point and explain latency, ownership, and failure trade-offs.',
      metrics: [
        ['7', 'partner APIs'],
        ['3', 'auth schemes'],
        ['18', 'client integrations'],
      ],
    },
    checks: [
      {
        id: 'edge-policy',
        prompt: 'Which responsibility belongs naturally at an API gateway?',
        options: [
          { id: 'auth-route', label: 'Authenticate, enforce quotas, and route' },
          { id: 'ledger', label: 'Own the accounting ledger' },
          { id: 'inventory', label: 'Decide inventory business rules' },
        ],
        correct: 'auth-route',
      },
      {
        id: 'risk',
        prompt: 'What is the main architectural risk of one gateway?',
        options: [
          { id: 'blast-radius', label: 'A bottleneck or large failure blast radius' },
          { id: 'no-logs', label: 'Gateways cannot emit logs' },
          { id: 'no-tls', label: 'Gateways cannot terminate TLS' },
        ],
        correct: 'blast-radius',
      },
    ],
    foundationPrompt:
      'Many public services duplicate authentication and routing rules. Which component creates one governed edge?',
    foundationFeedback:
      'An API gateway centralizes cross-cutting edge policy while routing to independently owned services.',
    stretch: {
      title: 'Aggregate without coupling everything',
      prompt:
        'A mobile home screen needs data from five services. Decide what the gateway may aggregate and how deadlines and partial failures work.',
      placeholder: 'The gateway would call… Each call gets a deadline of… On partial failure…',
    },
    transfer: {
      title: 'Protect a smart-home API',
      scenario:
        'Millions of devices call firmware, telemetry, and account services using multiple protocol versions. Internal services should not be internet-addressable.',
      task: 'Design the gateway boundary, version routing, authentication, and degraded behavior.',
      metrics: [
        ['6M', 'devices'],
        ['9', 'services'],
        ['4', 'protocol versions'],
      ],
    },
  }),
  'circuit-breaker': expandScenario({
    id: 'circuit-breaker',
    title: 'A failing tax service exhausts checkout',
    category: 'Resilience',
    concept: 'Circuit breaker',
    time: '9 min',
    icon: 'warning',
    scenario:
      'Checkout calls a tax service with no deadline. When tax slows down, request threads pile up until the entire checkout tier becomes unavailable.',
    task: 'Contain dependency failure with timeouts, a circuit breaker, and an explicit degraded response.',
    metrics: [
      ['19s', 'tax p95'],
      ['97%', 'threads busy'],
      ['41%', 'checkout errors'],
    ],
    options: [
      {
        id: 'breaker',
        title: 'Add a circuit breaker',
        description: 'Fail fast after repeated dependency failures and probe recovery.',
        icon: 'warning',
      },
      {
        id: 'infinite-retry',
        title: 'Retry without a limit',
        description: 'Keep calling tax until one request succeeds.',
        icon: 'refresh',
      },
      {
        id: 'bigger-pool',
        title: 'Double the thread pool',
        description: 'Allow more checkout calls to wait at once.',
        icon: 'server',
      },
    ],
    correctChoice: 'breaker',
    likelyEffect: 'Checkout stops waiting on a failing dependency',
    primaryRisk: 'The breaker opens too aggressively',
    correctFeedback:
      'Timeouts bound each call; a circuit breaker then fails fast when failures cross a threshold and uses limited probes to detect recovery. The product still needs a safe fallback or clear error.',
    wrongFeedback:
      'This increases waiting or retry pressure and can deepen the cascade. A circuit breaker limits calls to a failing dependency and preserves caller capacity.',
    constraintTitle: 'The tax service recovers after 40 seconds.',
    constraintBody:
      'Keeping the circuit open forever blocks valid orders, but sending the full backlog immediately could knock tax over again.',
    revisionPrompt:
      'Revise breaker states, recovery probes, and fallback behavior for safe restoration.',
    revisionPlaceholder:
      'After the open interval… A limited number of probes would… If they succeed…',
    hints: ['Half-open probes', 'Bounded fallback'],
    baseline: {
      title: 'Stop a recommendation cascade',
      scenario:
        'A product page waits on a recommendation service. When recommendations fail, page servers exhaust connections and even core product details disappear.',
      task: 'Contain the failure and define a useful fallback plus one false-positive risk.',
      metrics: [
        ['12s', 'dependency p95'],
        ['89%', 'connections used'],
        ['54%', 'page failures'],
      ],
    },
    checks: [
      {
        id: 'open',
        prompt: 'What should an open circuit do?',
        options: [
          { id: 'fast-fail', label: 'Fail fast without calling the dependency' },
          { id: 'retry-all', label: 'Retry every request immediately' },
          { id: 'wait', label: 'Wait indefinitely for the dependency' },
        ],
        correct: 'fast-fail',
      },
      {
        id: 'half-open',
        prompt: 'Why use a half-open state?',
        options: [
          { id: 'probe', label: 'Probe recovery with limited traffic' },
          { id: 'cache', label: 'Cache every dependency response forever' },
          { id: 'scale', label: 'Double all caller instances' },
        ],
        correct: 'probe',
      },
    ],
    foundationPrompt:
      'One optional dependency is failing and consuming all caller connections. Which control stops the cascade?',
    foundationFeedback:
      'A circuit breaker fails fast during sustained dependency failure and cautiously tests recovery.',
    stretch: {
      title: 'Tune without hiding real incidents',
      prompt:
        'Choose the failure window, threshold, open duration, and observability for a dependency with occasional brief spikes.',
      placeholder: 'I would count failures over… The breaker opens when… Operators would see…',
    },
    transfer: {
      title: 'Isolate a shipping quote provider',
      scenario:
        'An order service calls three shipping providers. One provider intermittently takes 25 seconds and causes order requests to time out.',
      task: 'Design per-provider breakers, deadlines, fallback quotes, and recovery probes.',
      metrics: [
        ['25s', 'slow provider'],
        ['3', 'providers'],
        ['3s', 'order deadline'],
      ],
    },
  }),
  'service-discovery': expandScenario({
    id: 'service-discovery',
    title: 'Autoscaled workers keep changing addresses',
    category: 'Scalability',
    concept: 'Service discovery',
    time: '9 min',
    icon: 'compass',
    scenario:
      'StreamForge workers autoscale every few minutes, but the API uses a static list of worker IPs. New workers receive no traffic and terminated workers keep getting calls.',
    task: 'Let clients find healthy service instances dynamically without hardcoded addresses.',
    metrics: [
      ['240', 'worker instances'],
      ['3 min', 'scale interval'],
      ['17%', 'stale targets'],
    ],
    options: [
      {
        id: 'registry',
        title: 'Add service discovery',
        description: 'Register healthy instances and resolve the current service set.',
        icon: 'compass',
      },
      {
        id: 'config-file',
        title: 'Ship a static IP file',
        description: 'Deploy a new address list with each scaling event.',
        icon: 'download',
      },
      {
        id: 'shared-db',
        title: 'Put jobs in the product database',
        description: 'Use a shared SQL table as the request endpoint.',
        icon: 'database',
      },
    ],
    correctChoice: 'registry',
    likelyEffect: 'Clients resolve the live instance set',
    primaryRisk: 'Stale registry data misroutes traffic',
    correctFeedback:
      'Service discovery decouples a logical service name from changing instance addresses. Health registration, expiry, client caching, and registry availability determine how quickly failures disappear.',
    wrongFeedback:
      'This keeps endpoint knowledge static or mixes it into unrelated storage. Discovery provides a current mapping from service identity to healthy instances.',
    constraintTitle: 'Instances can crash without deregistering.',
    constraintBody:
      'The registry may still list a dead worker, and clients cache discovery results for one minute.',
    revisionPrompt:
      'Revise health leases, cache lifetimes, and client retry behavior to remove dead endpoints quickly.',
    revisionPlaceholder: 'Each instance would renew… Clients cache for… On connection failure…',
    hints: ['Expiring leases', 'Client-side health feedback'],
    baseline: {
      title: 'Find changing transcoder instances',
      scenario:
        'A video API calls transcoders by IP. Autoscaling adds and removes hundreds of transcoders each hour.',
      task: 'Design registration, lookup, health expiry, and behavior when discovery itself is unavailable.',
      metrics: [
        ['600', 'instances / hour'],
        ['45s', 'startup time'],
        ['11%', 'failed calls'],
      ],
    },
    checks: [
      {
        id: 'mapping',
        prompt: 'What does service discovery resolve?',
        options: [
          { id: 'instances', label: 'A logical service name to healthy instances' },
          { id: 'rows', label: 'A database query to cached rows' },
          { id: 'users', label: 'A username to a password' },
        ],
        correct: 'instances',
      },
      {
        id: 'lease',
        prompt: 'Why should registrations expire?',
        options: [
          { id: 'crash', label: 'Crashed instances may never deregister' },
          { id: 'latency', label: 'Expiry makes every call faster' },
          { id: 'storage', label: 'Services cannot have stable names' },
        ],
        correct: 'crash',
      },
    ],
    foundationPrompt:
      'Service instances autoscale and change addresses continuously. Which component maps a stable name to healthy endpoints?',
    foundationFeedback:
      'Service discovery maintains the live endpoint set behind a stable service identity.',
    stretch: {
      title: 'Survive a registry outage',
      prompt:
        'The registry is unreachable for two minutes. Explain cached endpoint use, safety limits, and recovery without dropping all traffic.',
      placeholder: 'Clients would retain… Entries remain usable for… Failed cached targets would…',
    },
    transfer: {
      title: 'Discover regional model servers',
      scenario:
        'An inference gateway sends calls to GPU model servers that join, drain, and fail across three regions.',
      task: 'Design discovery metadata, health, draining, regional preference, and registry-outage behavior.',
      metrics: [
        ['900', 'GPU servers'],
        ['3', 'regions'],
        ['20s', 'drain window'],
      ],
    },
  }),
  'consistent-hashing': expandScenario({
    id: 'consistent-hashing',
    title: 'Adding cache nodes flushes almost every key',
    category: 'Data & Storage',
    concept: 'Consistent hashing',
    time: '10 min',
    icon: 'cache',
    scenario:
      'TuneBox maps cache keys with hash modulo node count. Adding one node remaps nearly every key, causing a cache-miss storm against the database.',
    task: 'Distribute keys so membership changes move only a bounded share while keeping load reasonably even.',
    metrics: [
      ['40', 'cache nodes'],
      ['96%', 'keys remapped'],
      ['8x', 'database spike'],
    ],
    options: [
      {
        id: 'hash-ring',
        title: 'Use consistent hashing',
        description: 'Place keys and virtual nodes on a stable hash ring.',
        icon: 'cache',
      },
      {
        id: 'modulo',
        title: 'Keep modulo hashing',
        description: 'Compute hash(key) modulo the current node count.',
        icon: 'refresh',
      },
      {
        id: 'one-cache',
        title: 'Use one cache node',
        description: 'Store every key on a single larger host.',
        icon: 'server',
      },
    ],
    correctChoice: 'hash-ring',
    likelyEffect: 'Membership changes remap fewer keys',
    primaryRisk: 'Uneven key distribution creates hot nodes',
    correctFeedback:
      'Consistent hashing limits key movement when nodes join or leave. Virtual nodes smooth distribution, but hot keys, replication, and membership agreement still need explicit handling.',
    wrongFeedback:
      'This either remaps most keys or restores a single-node bottleneck. A consistent hash ring preserves most key assignments across membership changes.',
    constraintTitle: 'Two adjacent nodes fail together.',
    constraintBody:
      'A single copy per key would create a large cold region and overload the next node on the ring.',
    revisionPrompt:
      'Revise the ring with virtual nodes and replicas that survive correlated failure without excessive coordination.',
    revisionPlaceholder:
      'Each physical node would own… Each key would be copied to… Membership updates…',
    hints: ['Virtual nodes', 'Distinct failure-domain replicas'],
    baseline: {
      title: 'Stabilize a session cache',
      scenario:
        'A session tier adds nodes each morning and removes them each night. Modulo hashing invalidates almost all sessions on every resize.',
      task: 'Reduce remapping and explain balance, replication, and membership costs.',
      metrics: [
        ['24', 'cache nodes'],
        ['14M', 'sessions'],
        ['92%', 'remapped'],
      ],
    },
    checks: [
      {
        id: 'movement',
        prompt: 'What is the main benefit of consistent hashing?',
        options: [
          { id: 'limited', label: 'Only part of the keyspace moves on membership change' },
          { id: 'none', label: 'Keys never move under any change' },
          { id: 'ordered', label: 'All values become strongly consistent' },
        ],
        correct: 'limited',
      },
      {
        id: 'vnodes',
        prompt: 'Why assign virtual nodes?',
        options: [
          { id: 'balance', label: 'Spread ownership more evenly across hosts' },
          { id: 'encrypt', label: 'Encrypt cache values' },
          { id: 'persist', label: 'Persist every value to SQL' },
        ],
        correct: 'balance',
      },
    ],
    foundationPrompt:
      'A cache cluster frequently changes size and modulo hashing causes mass misses. Which strategy limits remapping?',
    foundationFeedback: 'Consistent hashing preserves most key placement as nodes join or leave.',
    stretch: {
      title: 'Handle one celebrity hot key',
      prompt:
        'One key receives 20% of all traffic. Explain why ring balance is insufficient and add a hot-key strategy.',
      placeholder: 'The ring balances key count, but… For this hot key I would…',
    },
    transfer: {
      title: 'Place image transformations',
      scenario:
        'An image service assigns transformation keys to workers. Workers scale hourly, and recomputing a missing transformation is expensive.',
      task: 'Design stable placement, replication, membership changes, and hot-key mitigation.',
      metrics: [
        ['180', 'workers'],
        ['70M', 'transform keys'],
        ['9s', 'recompute cost'],
      ],
    },
  }),
  'event-driven-architecture': expandScenario({
    id: 'event-driven-architecture',
    title: 'Order creation waits on six downstream systems',
    category: 'Resilience',
    concept: 'Event-driven architecture',
    time: '11 min',
    icon: 'queue',
    scenario:
      'An order request synchronously calls email, analytics, loyalty, inventory, fraud, and shipping. One slow consumer delays confirmation and couples every release.',
    task: 'Publish durable order events so independent consumers react asynchronously with clear delivery semantics.',
    metrics: [
      ['6', 'downstream calls'],
      ['7.2s', 'confirmation p95'],
      ['23%', 'dependency errors'],
    ],
    options: [
      {
        id: 'event-bus',
        title: 'Publish domain events',
        description: 'Commit the order, then let independent consumers process durable events.',
        icon: 'queue',
      },
      {
        id: 'more-sync',
        title: 'Add more synchronous retries',
        description: 'Retry every downstream call before confirming.',
        icon: 'refresh',
      },
      {
        id: 'shared-tables',
        title: 'Let consumers poll order tables',
        description: 'Give every downstream service direct database access.',
        icon: 'database',
      },
    ],
    correctChoice: 'event-bus',
    likelyEffect: 'Order confirmation decouples from consumers',
    primaryRisk: 'Duplicate or out-of-order event handling',
    correctFeedback:
      'Durable events decouple order confirmation from independent reactions and let consumers recover at their own pace. Producers and consumers must handle atomic publication, duplicates, schema evolution, and ordering.',
    wrongFeedback:
      'This keeps services tightly coupled or shares private storage. Domain events provide a durable contract for asynchronous reactions after the order commits.',
    constraintTitle: 'The broker delivers an event twice.',
    constraintBody:
      'Charging loyalty points twice or creating two shipments would be harmful, and exactly-once delivery cannot be assumed.',
    revisionPrompt:
      'Revise consumers for idempotency and explain how the order write and event publication stay consistent.',
    revisionPlaceholder: 'Each event would carry… Consumers would record… The producer would use…',
    hints: ['Idempotency key', 'Transactional outbox'],
    baseline: {
      title: 'Decouple an account signup',
      scenario:
        'Signup waits for CRM, welcome email, analytics, and profile-image setup. CRM outages prevent account creation.',
      task: 'Choose synchronous versus event-driven steps and explain delivery, latency, and consistency trade-offs.',
      metrics: [
        ['4', 'downstream systems'],
        ['5.8s', 'signup p95'],
        ['16%', 'CRM errors'],
      ],
    },
    checks: [
      {
        id: 'producer',
        prompt: 'When should an OrderCreated event become publishable?',
        options: [
          { id: 'commit', label: 'Only with a successfully committed order' },
          { id: 'before', label: 'Before validating or saving the order' },
          { id: 'email', label: 'Only after every email succeeds' },
        ],
        correct: 'commit',
      },
      {
        id: 'duplicate',
        prompt: 'How should a consumer handle redelivery?',
        options: [
          { id: 'idempotent', label: 'Use event identity to make processing idempotent' },
          { id: 'assume', label: 'Assume duplicates never happen' },
          { id: 'delete', label: 'Delete the order' },
        ],
        correct: 'idempotent',
      },
    ],
    foundationPrompt:
      'An optional downstream outage blocks a core transaction. Which design decouples that reaction durably?',
    foundationFeedback:
      'Durable domain events let independent consumers react without extending the core request path.',
    stretch: {
      title: 'Evolve an event contract',
      prompt:
        'Add a field and change an old meaning while three consumer versions run. Design compatible schema evolution and monitoring.',
      placeholder:
        'The producer would add… Older consumers would… Compatibility would be checked by…',
    },
    transfer: {
      title: 'Coordinate a media upload',
      scenario:
        'After upload, a platform must transcode video, scan safety, index search, notify followers, and update analytics.',
      task: 'Design events, consumer idempotency, ordering boundaries, retries, and user-visible progress.',
      metrics: [
        ['5', 'consumer groups'],
        ['80K', 'uploads / hour'],
        ['15 min', 'processing window'],
      ],
    },
  }),
  'leader-election': expandScenario({
    id: 'leader-election',
    title: 'Three schedulers send the same invoice',
    category: 'Resilience',
    concept: 'Leader election',
    time: '10 min',
    icon: 'target',
    scenario:
      'Three scheduler replicas improve availability, but every replica runs the same billing job and customers receive duplicate invoices.',
    task: 'Elect one active scheduler using bounded leases while keeping failover safe and duplicate work controlled.',
    metrics: [
      ['3', 'scheduler replicas'],
      ['2.7%', 'duplicate invoices'],
      ['30s', 'failover target'],
    ],
    options: [
      {
        id: 'lease-election',
        title: 'Use lease-based leader election',
        description: 'Allow one scheduler to hold a renewable, expiring leadership lease.',
        icon: 'target',
      },
      {
        id: 'all-active',
        title: 'Keep every scheduler active',
        description: 'Let each replica run every billing cycle.',
        icon: 'server',
      },
      {
        id: 'one-host',
        title: 'Run one permanent scheduler',
        description: 'Remove replicas and depend on a single host.',
        icon: 'database',
      },
    ],
    correctChoice: 'lease-election',
    likelyEffect: 'One replica coordinates scheduled work',
    primaryRisk: 'A stale leader continues after losing its lease',
    correctFeedback:
      'An expiring lease allows one active coordinator and automatic failover. Fencing and idempotent jobs are still required because pauses or partitions can make an old leader act after a new one is elected.',
    wrongFeedback:
      'This either preserves duplicate execution or creates a permanent availability bottleneck. Leader election coordinates one active scheduler among redundant replicas.',
    constraintTitle: 'The leader pauses for 45 seconds during a network partition.',
    constraintBody:
      'Its lease expires and another replica becomes leader, but the old process resumes believing it still owns the job.',
    revisionPrompt:
      'Revise the design with fencing and idempotency so a stale leader cannot corrupt newer work.',
    revisionPlaceholder:
      'Each leadership term would receive… Storage would reject… Jobs would deduplicate by…',
    hints: ['Monotonic fencing token', 'Idempotent job key'],
    baseline: {
      title: 'Choose one cleanup coordinator',
      scenario:
        'Four replicas scan expired sessions. Running all four duplicates work; running one fixed replica makes cleanup unavailable after a crash.',
      task: 'Design leadership, lease renewal, failover time, and stale-leader protection.',
      metrics: [
        ['4', 'replicas'],
        ['9M', 'sessions'],
        ['60s', 'cleanup interval'],
      ],
    },
    checks: [
      {
        id: 'lease',
        prompt: 'Why should leadership use an expiring lease?',
        options: [
          { id: 'failover', label: 'Another replica can take over after failure' },
          { id: 'forever', label: 'The first leader owns leadership forever' },
          { id: 'speed', label: 'It makes database reads instantaneous' },
        ],
        correct: 'failover',
      },
      {
        id: 'fencing',
        prompt: 'What does a fencing token prevent?',
        options: [
          { id: 'stale', label: 'An old leader writing after a newer term begins' },
          { id: 'cache', label: 'A cache entry expiring' },
          { id: 'dns', label: 'A DNS response changing' },
        ],
        correct: 'stale',
      },
    ],
    foundationPrompt:
      'Several replicas provide availability, but exactly one should coordinate a periodic job. Which design fits?',
    foundationFeedback:
      'Lease-based leader election selects one active coordinator while preserving replica failover.',
    stretch: {
      title: 'Choose lease timing',
      prompt:
        'Set lease duration and renewal cadence for a scheduler with occasional 10-second pauses. Explain the failover-versus-false-election trade-off.',
      placeholder: 'The lease lasts… Renewals happen… This means worst-case failover is…',
    },
    transfer: {
      title: 'Coordinate a partition controller',
      scenario:
        'Five controllers can reassign broker partitions, but concurrent assignments could send one partition to two owners.',
      task: 'Design election, fencing, failover, and an idempotent reassignment workflow.',
      metrics: [
        ['5', 'controllers'],
        ['8K', 'partitions'],
        ['20s', 'recovery target'],
      ],
    },
  }),
  backpressure: expandScenario({
    id: 'backpressure',
    title: 'Producers overwhelm the event pipeline',
    category: 'Resilience',
    concept: 'Backpressure',
    time: '10 min',
    icon: 'queue',
    scenario:
      'Sensor producers emit 90,000 events per second while consumers sustain 55,000. Queue depth and processing delay grow without bound until storage fills.',
    task: 'Bound the system by signaling overload, controlling producers, and defining what may wait, degrade, or drop.',
    metrics: [
      ['90K', 'events / sec'],
      ['55K', 'consumer capacity'],
      ['43 min', 'queue delay'],
    ],
    options: [
      {
        id: 'backpressure',
        title: 'Apply backpressure',
        description: 'Bound buffers and slow, reject, or sample producers under overload.',
        icon: 'queue',
      },
      {
        id: 'unbounded',
        title: 'Use an unbounded queue',
        description: 'Accept every event and let backlog grow indefinitely.',
        icon: 'database',
      },
      {
        id: 'retry-now',
        title: 'Retry rejected events immediately',
        description: 'Have all producers resend at once without delay.',
        icon: 'refresh',
      },
    ],
    correctChoice: 'backpressure',
    likelyEffect: 'Overload becomes bounded and visible',
    primaryRisk: 'Important data is delayed or rejected',
    correctFeedback:
      'Backpressure makes downstream capacity a first-class limit. Bounded buffers, admission control, producer pacing, and priority policies prevent overload from becoming an unbounded outage.',
    wrongFeedback:
      'This hides overload temporarily or amplifies it with synchronized retries. Backpressure bounds queued work and communicates capacity limits upstream.',
    constraintTitle: 'Safety alerts cannot be dropped.',
    constraintBody:
      'Routine telemetry may be sampled during overload, but high-priority safety alerts need reserved capacity and bounded latency.',
    revisionPrompt:
      'Revise admission, priority, and retry policies to protect alerts while shedding routine load.',
    revisionPlaceholder: 'I would reserve… Routine telemetry would… Rejected producers retry with…',
    hints: ['Priority lanes', 'Exponential backoff with jitter'],
    baseline: {
      title: 'Protect an image-processing queue',
      scenario:
        'Uploads arrive twice as fast as image workers can process them. Queue age grows for hours and worker restarts make it worse.',
      task: 'Bound accepted work and explain producer experience, latency, and data-loss choices.',
      metrics: [
        ['12K', 'uploads / min'],
        ['6K', 'worker capacity'],
        ['2.4h', 'oldest job'],
      ],
    },
    checks: [
      {
        id: 'signal',
        prompt: 'What does backpressure communicate?',
        options: [
          { id: 'capacity', label: 'Downstream cannot safely accept more work now' },
          { id: 'success', label: 'All work has completed' },
          { id: 'storage', label: 'Storage is always unlimited' },
        ],
        correct: 'capacity',
      },
      {
        id: 'retry',
        prompt: 'How should rejected producers retry?',
        options: [
          { id: 'jitter', label: 'Use bounded exponential backoff with jitter' },
          { id: 'instant', label: 'All retry immediately in lockstep' },
          { id: 'forever', label: 'Hold every connection open forever' },
        ],
        correct: 'jitter',
      },
    ],
    foundationPrompt:
      'Incoming work persistently exceeds processing capacity. Which control prevents unbounded queue growth?',
    foundationFeedback:
      'Backpressure bounds work and gives producers a deliberate slow-down, retry, or rejection signal.',
    stretch: {
      title: 'Set an admission budget',
      prompt:
        'Choose queue and latency limits, overload signals, and recovery behavior for bursty producers without causing a retry storm.',
      placeholder: 'The queue accepts up to… Above that… Producers retry… Recovery ramps at…',
    },
    transfer: {
      title: 'Bound a live-chat fanout',
      scenario:
        'A celebrity broadcast creates 200,000 messages per second, but fanout workers sustain 120,000. Moderation events must remain timely.',
      task: 'Design bounded queues, priority, producer feedback, shedding, and recovery.',
      metrics: [
        ['200K', 'messages / sec'],
        ['120K', 'worker capacity'],
        ['2s', 'moderation target'],
      ],
    },
  }),
  'multi-region-lab': expandScenario({
    id: 'multi-region-lab',
    isPremium: true,
    title: 'A regional outage takes checkout offline',
    category: 'Resilience',
    concept: 'Multi-region architecture',
    time: '18 min',
    icon: 'compass',
    scenario:
      'OrbitCart serves the world from one US region. A regional network failure makes checkout unreachable, while the business requires recovery within five minutes and at most one minute of order data loss.',
    task: 'Design a multi-region checkout architecture with explicit traffic, data, failover, and recovery trade-offs.',
    metrics: [
      ['5 min', 'recovery target'],
      ['1 min', 'data-loss budget'],
      ['3', 'customer regions'],
    ],
    options: [
      {
        id: 'warm-standby',
        title: 'Warm regional standby',
        description: 'Replicate data continuously and keep tested capacity ready for failover.',
        icon: 'compass',
      },
      {
        id: 'nightly-backup',
        title: 'Restore a nightly backup',
        description: 'Rebuild the failed region from the previous night.',
        icon: 'database',
      },
      {
        id: 'dns-only',
        title: 'Change DNS only',
        description: 'Point traffic to a region with no synchronized checkout state.',
        icon: 'server',
      },
    ],
    correctChoice: 'warm-standby',
    likelyEffect: 'Checkout can recover inside the regional outage target',
    primaryRisk: 'Replication lag or unsafe failover loses orders',
    correctFeedback:
      'A warm standby balances recovery speed and operating cost. Meeting both objectives still requires continuous replication, tested promotion, health-based traffic control, and reconciliation for in-flight orders.',
    wrongFeedback:
      'This cannot meet both the five-minute recovery target and one-minute data-loss budget. A prepared standby with continuous replication creates a credible regional recovery path.',
    constraintTitle: 'The regions lose contact but both remain online.',
    constraintBody:
      'Failing both regions into write mode could accept conflicting payments and duplicate order numbers during the partition.',
    revisionPrompt:
      'Revise write ownership and fencing so only one region accepts authoritative checkout writes during a partition.',
    revisionPlaceholder: 'Write authority would be granted by… A region without the lease would…',
    hints: ['Single write authority', 'Fencing token and idempotency'],
    baseline: {
      title: 'Set recovery objectives for a booking platform',
      scenario:
        'StayFinder runs reservations in one region. Leadership says the service should be “highly available,” but has not defined acceptable downtime or lost bookings.',
      task: 'Propose recovery and data-loss objectives, then choose a regional posture and explain its latency and coordination costs.',
      metrics: [
        ['$48K', 'revenue / outage hour'],
        ['2.1K', 'bookings / min'],
        ['1', 'active region'],
      ],
    },
    checks: [
      {
        id: 'rto',
        prompt: 'What does a five-minute recovery time objective constrain?',
        options: [
          { id: 'downtime', label: 'How long service recovery may take' },
          { id: 'data-loss', label: 'How much committed data may be lost' },
          { id: 'latency', label: 'Every request’s response time' },
        ],
        correct: 'downtime',
      },
      {
        id: 'split-brain',
        prompt: 'What prevents split-brain checkout writes?',
        options: [
          { id: 'fencing', label: 'One fenced write authority per term' },
          { id: 'ttl', label: 'A longer browser cache lifetime' },
          { id: 'round-robin', label: 'Round-robin writes across both regions' },
        ],
        correct: 'fencing',
      },
    ],
    foundationPrompt:
      'Which design can meet a short regional recovery target without paying for two fully active write regions?',
    foundationFeedback:
      'A warm standby keeps replicated state and prepared capacity available for a controlled promotion.',
    stretch: {
      title: 'Run a controlled region evacuation',
      prompt:
        'Plan detection, traffic drain, write fencing, database promotion, validation, and rollback for a real evacuation drill.',
      placeholder:
        'The evacuation begins when… Before traffic moves… We verify… Rollback occurs if…',
    },
    transfer: {
      title: 'Keep a global wallet available',
      scenario:
        'A digital wallet needs regional reads but cannot allow two regions to spend the same balance. A full region may disappear for 20 minutes.',
      task: 'Design regional placement, write authority, failure detection, recovery, and reconciliation. State the user-visible degraded mode.',
      metrics: [
        ['4', 'regions'],
        ['0', 'duplicate spends allowed'],
        ['20 min', 'regional outage'],
      ],
    },
  }),
  'cache-deep-dive': expandScenario({
    id: 'cache-deep-dive',
    isPremium: true,
    title: 'A hot-key expiry melts the database',
    category: 'Performance',
    concept: 'Production cache design',
    time: '18 min',
    icon: 'cache',
    scenario:
      'PulseNews caches its home feed for 60 seconds. When the key expires, thousands of requests miss together, regenerate the same feed, and saturate the primary database.',
    task: 'Design layered caching that preserves freshness while preventing stampedes, hot-key overload, and unsafe invalidation.',
    metrics: [
      ['42K', 'requests / sec'],
      ['60s', 'shared expiry'],
      ['18x', 'database spike'],
    ],
    options: [
      {
        id: 'protected-cache',
        title: 'Add stampede protection',
        description: 'Use request coalescing, jittered expiry, and stale-while-revalidate.',
        icon: 'cache',
      },
      {
        id: 'shorter-ttl',
        title: 'Set a one-second TTL',
        description: 'Expire the hot feed even more frequently.',
        icon: 'clock',
      },
      {
        id: 'retry-misses',
        title: 'Retry every cache miss',
        description: 'Send failed regeneration queries back immediately.',
        icon: 'refresh',
      },
    ],
    correctChoice: 'protected-cache',
    likelyEffect: 'One regeneration serves many concurrent misses',
    primaryRisk: 'Stale content outlives an urgent correction',
    correctFeedback:
      'Request coalescing and jitter prevent synchronized regeneration, while stale-while-revalidate preserves availability. Critical corrections still need versioned keys or targeted invalidation with bounded stale windows.',
    wrongFeedback:
      'This increases regeneration frequency or amplifies database pressure. Production cache protection coordinates misses and spreads expiry work over time.',
    constraintTitle: 'Editors retract a dangerous breaking-news item.',
    constraintBody:
      'The feed may normally be stale for two minutes, but a retracted item must disappear from every cache layer within ten seconds.',
    revisionPrompt:
      'Revise cache identity, invalidation, and fallback so urgent removals beat normal stale-while-revalidate behavior.',
    revisionPlaceholder:
      'Urgent retractions would publish… Each cache layer would… If invalidation fails…',
    hints: ['Versioned feed generation', 'Targeted purge with short safety TTL'],
    baseline: {
      title: 'Diagnose a layered-cache incident',
      scenario:
        'A product page passes through a browser cache, CDN, service cache, and database. Price updates appear at different times and operators cannot tell which layer served a stale value.',
      task: 'Map freshness at every layer and propose observability, invalidation, and latency trade-offs.',
      metrics: [
        ['4', 'cache layers'],
        ['15 min', 'worst staleness'],
        ['7x', 'origin shielding'],
      ],
    },
    checks: [
      {
        id: 'coalescing',
        prompt: 'What does request coalescing do on a hot-key miss?',
        options: [
          { id: 'one-loader', label: 'One loader regenerates while others wait or use stale data' },
          { id: 'all-load', label: 'Every requester regenerates independently' },
          { id: 'delete', label: 'The entire cache cluster is deleted' },
        ],
        correct: 'one-loader',
      },
      {
        id: 'jitter',
        prompt: 'Why add jitter to cache lifetimes?',
        options: [
          { id: 'spread', label: 'Spread expirations and regeneration load over time' },
          { id: 'encrypt', label: 'Encrypt values before storage' },
          { id: 'order', label: 'Make writes strongly ordered' },
        ],
        correct: 'spread',
      },
    ],
    foundationPrompt:
      'Thousands of requests miss one key at the same instant. Which design protects the database while keeping latency low?',
    foundationFeedback:
      'Coalescing, jitter, and stale-while-revalidate turn a synchronized stampede into bounded regeneration.',
    stretch: {
      title: 'Design cache observability',
      prompt:
        'Specify per-layer metrics and tracing that distinguish fresh hits, stale hits, coalesced waits, regeneration failures, and invalidation lag.',
      placeholder: 'For each layer I would record… A trace would show… An alert fires when…',
    },
    transfer: {
      title: 'Protect live-score caches',
      scenario:
        'A championship score is requested 80,000 times per second. Most updates may lag five seconds, but a corrected final score must replace all cached versions immediately.',
      task: 'Design cache layers, key versions, regeneration protection, urgent invalidation, and failure behavior.',
      metrics: [
        ['80K', 'requests / sec'],
        ['5s', 'normal stale budget'],
        ['1', 'urgent correction path'],
      ],
    },
  }),
  cdn: {
    id: 'cdn',
    title: 'Profile photos load slowly worldwide',
    category: 'Performance',
    concept: 'CDN delivery',
    time: '9 min',
    icon: 'compass',
    scenario:
      'Connectly stores every profile photo in one Virginia object-storage region. Users in Singapore and Sydney wait several seconds while the same popular images cross the world for every request.',
    task: 'Reduce global image latency and repeated traffic to the origin without moving the upload service.',
    metrics: [
      ['3.8s', 'global p95'],
      ['22TB', 'origin / month'],
      ['1', 'origin region'],
    ],
    options: [
      {
        id: 'cdn',
        title: 'Add a CDN',
        description: 'Cache profile photos at edge locations near users.',
        icon: 'compass',
      },
      {
        id: 'queue',
        title: 'Add an upload queue',
        description: 'Process image uploads asynchronously.',
        icon: 'queue',
      },
      {
        id: 'read-replica',
        title: 'Add a SQL read replica',
        description: 'Copy profile database rows to another region.',
        icon: 'database',
      },
    ],
    correctChoice: 'cdn',
    likelyEffect: 'Images are served closer to users',
    primaryRisk: 'An old photo remains at the edge',
    correctFeedback:
      'A CDN serves reusable image bytes from nearby edge locations and shields the origin from repeated downloads. Cached objects can outlive a profile-photo update unless their identity or cache entry changes.',
    wrongFeedback:
      'This does not place the image bytes closer to viewers around the world. A CDN is designed to cache static assets at edge locations and reduce repeated origin traffic.',
    constraintTitle: 'A user replaces an embarrassing profile photo.',
    constraintBody:
      'The old photo is cached at edge locations for 24 hours. Refreshing the profile must not keep showing the old image.',
    revisionPrompt:
      'Revise the image URL or cache strategy so a newly uploaded photo appears immediately.',
    revisionPlaceholder: 'Each uploaded image would use… The profile record would then…',
    hints: ['Versioned URL', 'Targeted invalidation'],
    baseline: {
      title: 'Deliver breaking-news images globally',
      scenario:
        'WorldWire serves every image from one London origin. A breaking story sends millions of readers in Asia and North America to the same files.',
      task: 'Reduce global image latency and origin traffic while keeping publishing in London. Explain one trade-off.',
      metrics: [
        ['4.2s', 'global p95'],
        ['6M', 'image requests'],
        ['98%', 'origin egress'],
      ],
    },
    checkpoint: [
      {
        id: 'hit',
        prompt: 'What happens on a CDN cache hit?',
        options: [
          { id: 'edge', label: 'The edge serves the object without origin' },
          { id: 'origin', label: 'The origin regenerates it every time' },
          { id: 'database', label: 'A SQL replica returns the image' },
        ],
        correct: 'edge',
      },
      {
        id: 'update',
        prompt: 'What reliably makes a replaced image appear immediately?',
        options: [
          { id: 'version', label: 'Publish it at a new versioned URL' },
          { id: 'longer', label: 'Increase the old object’s lifetime' },
          { id: 'queue', label: 'Queue every image download' },
        ],
        correct: 'version',
      },
    ],
    foundation: {
      prompt:
        'Millions repeatedly download the same static logo from one origin. Which component serves copies near those users?',
      options: [
        {
          id: 'cdn',
          title: 'CDN',
          description: 'Cache the asset at distributed edges.',
          icon: 'compass',
        },
        {
          id: 'queue',
          title: 'Message queue',
          description: 'Store background jobs.',
          icon: 'queue',
        },
        {
          id: 'replica',
          title: 'Database replica',
          description: 'Copy relational data for reads.',
          icon: 'database',
        },
      ],
      correctChoice: 'cdn',
      feedback:
        'A CDN caches reusable static objects near viewers and reduces repeated trips to the origin.',
    },
    stretch: {
      title: 'Protect a private document',
      prompt:
        'Connectly will deliver private account exports through the CDN. Design authorization and short-lived access without making objects public.',
      placeholder: 'Before the CDN serves a private object… The URL or cookie would…',
    },
    transfer: {
      title: 'Distribute a game update',
      scenario:
        'Northstar Games releases a 6 GB patch worldwide. Every download comes from one Oregon bucket and saturates origin bandwidth.',
      task: 'Design the delivery path, explain cache behavior for a new patch version, and name one trade-off.',
      metrics: [
        ['6GB', 'patch size'],
        ['2.1M', 'players'],
        ['99%', 'origin bandwidth'],
      ],
    },
  },
}

export const scenarioLibrary = [
  {
    id: 'cache' as FreeScenarioId,
    title: 'A sale is slowing the catalog',
    category: 'Performance',
    concept: 'Caching',
    time: '8 min',
    icon: 'cache' as IconName,
  },
  ...scenarioIds
    .filter((scenarioId): scenarioId is Exclude<FreeScenarioId, 'cache'> => scenarioId !== 'cache')
    .map((scenarioId) => ({ ...conceptScenarios[scenarioId], id: scenarioId })),
]

export const conceptSummaries: Record<FreeScenarioId, string> = {
  cache:
    'Caching stores frequently requested data in faster memory so repeated reads avoid slower origin work. You’ll practice balancing quicker catalog responses against stale prices and deliberate invalidation.',
  'load-balancing':
    'Load balancing distributes incoming requests across healthy service instances so no single server carries all traffic. You’ll practice scaling checkout capacity while detecting failures and keeping unhealthy instances out of rotation.',
  queues:
    'Message queues buffer work between producers and consumers so tasks can be processed asynchronously and retried safely. You’ll practice absorbing traffic spikes without losing jobs, duplicating side effects, or hiding excessive delay.',
  'rate-limiting':
    'Rate limiting controls how many requests a client may send during a defined window to protect shared capacity. You’ll practice choosing fair limits that resist abuse without blocking legitimate bursts.',
  cdn: 'A content delivery network caches static assets at edge locations closer to users around the world. You’ll practice reducing global latency while managing cache freshness, private access, and origin load.',
  'database-replication':
    'Database replication maintains copies of data on additional nodes for read scale and recovery. You’ll practice directing reads safely while accounting for replication lag, failover, and authoritative writes.',
  'database-sharding':
    'Database sharding partitions records across multiple database nodes using a stable routing key. You’ll practice spreading storage and traffic without creating hot shards or expensive cross-shard operations.',
  'api-gateway':
    'An API gateway provides a single controlled entry point for routing, authentication, and cross-cutting API policies. You’ll practice centralizing protection without turning the gateway into a bottleneck or single point of failure.',
  'circuit-breaker':
    'A circuit breaker temporarily stops calls to a failing dependency so errors do not cascade through the system. You’ll practice selecting failure thresholds and degraded behavior while allowing safe recovery probes.',
  'service-discovery':
    'Service discovery keeps a current registry of service instances so callers can locate healthy destinations dynamically. You’ll practice handling stale registrations and rapid instance changes without misrouting traffic.',
  'consistent-hashing':
    'Consistent hashing maps keys onto a logical ring so adding or removing nodes moves only a limited share of data. You’ll practice balancing cache ownership while minimizing remapping and uneven hot spots.',
  'event-driven-architecture':
    'Event-driven architecture lets services publish durable facts that independent consumers react to asynchronously. You’ll practice decoupling workflows while handling ordering, duplicate delivery, and eventual consistency.',
  'leader-election':
    'Leader election selects one active coordinator among multiple candidates for work that must have a single owner. You’ll practice preventing split-brain execution while keeping coordination available after failures.',
  backpressure:
    'Backpressure slows, rejects, or sheds incoming work when consumers cannot keep up with producers. You’ll practice bounding queues and recovery rates without triggering retry storms or starving critical traffic.',
}

export const categoryLearningOrder = [
  'Performance',
  'Scalability',
  'Resilience',
  'Security',
  'Data & Storage',
] as const

export const pairedPremiumScenarioIds: Record<FreeScenarioId, PremiumScenarioId> = {
  cache: 'cache-deep-dive',
  'load-balancing': 'load-balancing-pro',
  queues: 'queues-pro',
  'rate-limiting': 'rate-limiting-pro',
  cdn: 'cdn-pro',
  'database-replication': 'multi-region-lab',
  'database-sharding': 'database-sharding-pro',
  'api-gateway': 'api-gateway-pro',
  'circuit-breaker': 'circuit-breaker-pro',
  'service-discovery': 'service-discovery-pro',
  'consistent-hashing': 'consistent-hashing-pro',
  'event-driven-architecture': 'event-driven-architecture-pro',
  'leader-election': 'leader-election-pro',
  backpressure: 'backpressure-pro',
}

export const generatedPremiumScenarios = Object.fromEntries(
  scenarioIds
    .filter(
      (scenarioId): scenarioId is Exclude<FreeScenarioId, 'cache' | 'database-replication'> =>
        scenarioId !== 'cache' && scenarioId !== 'database-replication',
    )
    .map((scenarioId) => {
      const base = conceptScenarios[scenarioId]
      const premiumId = pairedPremiumScenarioIds[scenarioId]
      return [
        premiumId,
        {
          ...base,
          id: premiumId,
          isPremium: true,
          title: `${base.concept}: production lab`,
          time: '18 min',
          scenario: `${base.scenario} A second dependency is now degraded, traffic is uneven across regions, and the team needs a safe rollout with measurable rollback criteria.`,
          task: `${base.task} Add production guardrails, observability, capacity limits, and a failure-safe rollback plan.`,
          constraintTitle: `Production escalation: ${base.constraintTitle}`,
          constraintBody: `${base.constraintBody} The response must also preserve service during a partial regional failure.`,
          revisionPrompt: `${base.revisionPrompt} Include alert thresholds, ownership, and rollback criteria.`,
          baseline: {
            ...base.baseline,
            title: `${base.baseline.title} under production pressure`,
            task: `${base.baseline.task} State an SLO, an overload boundary, and the signal that triggers rollback.`,
          },
          stretch: {
            ...base.stretch,
            title: `${base.stretch.title} at production scale`,
            prompt: `${base.stretch.prompt} Include observability, capacity, staged rollout, and rollback.`,
          },
          transfer: {
            ...base.transfer,
            task: `${base.transfer.task} Include degraded behavior, operational signals, and a tested recovery path.`,
          },
        } satisfies ConceptScenarioConfig,
      ]
    }),
) as Record<
  Exclude<PremiumScenarioId, 'cache-deep-dive' | 'multi-region-lab'>,
  ConceptScenarioConfig
>

export const scenarioConfigs: Record<Exclude<ScenarioId, 'cache'>, ConceptScenarioConfig> = {
  ...conceptScenarios,
  ...generatedPremiumScenarios,
}

export const isPremiumScenarioId = (scenarioId: ScenarioId): scenarioId is PremiumScenarioId =>
  premiumScenarioIds.includes(scenarioId as PremiumScenarioId)

export const matchedTasks = {
  X: {
    id: 'event-ticket-availability',
    title: 'Keep a concert seat map current',
    scenario:
      'ArenaNow is opening ticket sales for a sold-out tour. Thousands of fans refresh the same seat map while short holds and completed purchases update availability.',
    task: 'Design the read path so the primary database handles fewer seat-map requests. A held or sold seat must disappear from the map within 30 seconds.',
    metrics: [
      ['12K', 'reads / min'],
      ['24', 'changes / min'],
      ['91%', 'DB load'],
    ],
  },
  Y: {
    id: 'flash-sale-inventory',
    title: 'Keep flash-sale stock accurate',
    scenario:
      'DropShop is releasing 500 limited-edition keyboards. Thousands of shoppers refresh the product page while purchases rapidly reduce the remaining stock.',
    task: 'Design the read path so the primary database handles fewer inventory requests. A sold-out item must appear unavailable within 30 seconds.',
    metrics: [
      ['14K', 'reads / min'],
      ['31', 'changes / min'],
      ['93%', 'DB load'],
    ],
  },
} as const

export const choices = [
  {
    id: 'cache',
    title: 'Add a cache',
    description: 'Keep popular catalog responses in fast memory.',
    icon: 'cache' as IconName,
  },
  {
    id: 'replica',
    title: 'Add a read replica',
    description: 'Serve reads from a copy of the primary database.',
    icon: 'database' as IconName,
  },
  {
    id: 'queue',
    title: 'Add a message queue',
    description: 'Move work into asynchronous processing.',
    icon: 'queue' as IconName,
  },
]