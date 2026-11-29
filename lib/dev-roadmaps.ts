/**
 * The Development skill's roadmaps: one per language, from the first
 * variable to an entry-level job. Each language climbs the same four tiers
 * (foundations, the core language, going deeper, job-ready), and each tier is
 * a run of modules, each a short checklist of topics.
 *
 * Plain data, shared by the server (which checks every id that arrives in an
 * action against it) and the client (which draws it). Ids are what's stored:
 * a crossed-off topic is the row "python.errors.try-except", and a note's
 * module is "errors". A topic's id is its title as a slug, so renaming a
 * topic's title would orphan the ticks already on it: give it an explicit id
 * (`[id, title]`) when you reword one.
 */

export const DEV_LANGUAGE_KEYS = ["python", "javascript", "java", "rust", "go"] as const;
export type DevLanguageKey = (typeof DEV_LANGUAGE_KEYS)[number];

export type DevTopic = {
  /** "python.errors.try-except": what's stored when it's crossed off. */
  id: string;
  title: string;
};

export type DevModule = {
  /** "errors": unique within its language. */
  id: string;
  title: string;
  /** What you can do once it's done, in a line. */
  goal: string;
  topics: readonly DevTopic[];
};

export type DevTier = {
  title: string;
  blurb: string;
  modules: readonly DevModule[];
};

export type DevLanguage = {
  key: DevLanguageKey;
  name: string;
  /** Two letters for its badge. */
  mark: string;
  /** What it's mostly used for, in a line. */
  tagline: string;
  /** A CSS colour (a var from globals.css), light and dark. */
  colour: string;
  tiers: readonly DevTier[];
};

/** "Error handling, try/except" → "error-handling-try-except". */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
}

type RawTopic = string | readonly [id: string, title: string];
type RawModule = { id: string; title: string; goal: string; topics: readonly RawTopic[] };

const mod = (id: string, title: string, goal: string, topics: readonly RawTopic[]): RawModule => ({
  id,
  title,
  goal,
  topics,
});

/** The four tiers every roadmap climbs. */
const TIERS = [
  { title: "Foundations", blurb: "Enough to write small programs that work." },
  { title: "Core language", blurb: "How the language really works: the parts every codebase leans on." },
  { title: "Going deeper", blurb: "What separates someone who can code from someone a team can trust." },
  { title: "Job-ready", blurb: "The frameworks, data and shipping skills entry-level roles ask for." },
] as const;

function build(
  key: DevLanguageKey,
  meta: Omit<DevLanguage, "key" | "tiers">,
  tiers: readonly [RawModule[], RawModule[], RawModule[], RawModule[]],
): DevLanguage {
  return {
    key,
    ...meta,
    tiers: tiers.map((modules, i) => ({
      ...TIERS[i],
      modules: modules.map((raw) => ({
        id: raw.id,
        title: raw.title,
        goal: raw.goal,
        topics: raw.topics.map((topic) => {
          const [id, title] = typeof topic === "string" ? [slugify(topic), topic] : topic;
          return { id: `${key}.${raw.id}.${id}`, title };
        }),
      })),
    })),
  };
}

// ---------------------------------------------------------------- Python

const PYTHON = build(
  "python",
  {
    name: "Python",
    mark: "Py",
    tagline: "Backends and APIs, scripting, automation and data.",
    colour: "var(--lang-python)",
  },
  [
    [
      mod("setup", "Setup & tooling", "Run Python on your machine the way teams do.", [
        "Install Python 3 and set up an editor (VS Code or PyCharm)",
        "Run scripts, and use the REPL",
        "Install packages with pip",
        "Virtual environments with venv",
        "PEP 8 style, and a formatter (Ruff or Black)",
      ]),
      mod("basics", "Variables & types", "Hold and change data, and know what type it is.", [
        "Variables and naming",
        "Numbers: int, float and arithmetic",
        "Strings, f-strings and string methods",
        "Booleans and None",
        "Type conversion and input()",
        "Comments and docstrings",
      ]),
      mod("control", "Control flow", "Make decisions and repeat work.", [
        "if / elif / else",
        "Comparison and logical operators",
        "for loops and range()",
        "while loops, break and continue",
        "Truthiness: what counts as False",
        "match statements (3.10+)",
      ]),
      mod("collections", "Data structures", "Pick the right container for the data.", [
        "Lists and list methods",
        "Tuples and unpacking",
        "Dictionaries",
        "Sets",
        "Slicing",
        "List, dict and set comprehensions",
      ]),
      mod("functions", "Functions", "Break a program into small, reusable pieces.", [
        "def, parameters and return",
        "Default, keyword and keyword-only arguments",
        "*args and **kwargs",
        "Scope and the LEGB rule",
        "Lambdas",
        "Type hints on functions",
      ]),
    ],
    [
      mod("errors", "Error handling", "Fail well: handle what you can, let the rest rise.", [
        "try / except",
        "else and finally",
        "Raising exceptions",
        "Custom exception classes",
        "Context managers and with",
        "The common built-in exceptions",
      ]),
      mod("files", "Files & data formats", "Read and write the data real programs pass around.", [
        "Reading and writing files",
        "Paths with pathlib",
        "JSON with the json module",
        "CSV with the csv module",
        "Environment variables and config",
      ]),
      mod("modules", "Modules & packages", "Organise code across files, and use the standard library.", [
        "import and from ... import",
        "Writing your own modules",
        "Packages and __init__.py",
        'if __name__ == "__main__"',
        "Standard library: os, sys, datetime, collections",
      ]),
      mod("oop", "Object-oriented Python", "Model things with classes, and know when not to.", [
        "Classes, instances and __init__",
        "Instance, class and static methods",
        "Inheritance and super()",
        "Dunder methods: __repr__, __eq__, __len__",
        "Properties with @property",
        "Dataclasses",
        "Composition over inheritance",
      ]),
      mod("functional", "Iterators & functional tools", "Write Pythonic loops, generators and decorators.", [
        "Iterables and iterators",
        "Generators and yield",
        "Decorators",
        "enumerate, zip, map and filter",
        "functools: partial and lru_cache",
        "itertools",
      ]),
    ],
    [
      mod("typing", "Type hints & checking", "Catch bugs before running the code.", [
        "Annotations, and checking them with mypy or pyright",
        "Optional and union types",
        "Generics and TypeVar",
        "Protocols",
        "TypedDict",
        "Validated models with Pydantic",
      ]),
      mod("async", "Concurrency & async", "Do many things at once without tripping over them.", [
        "The GIL: threads vs processes",
        "threading and concurrent.futures",
        "asyncio, async and await",
        "Tasks and asyncio.gather",
        "Async HTTP with httpx",
      ]),
      mod("testing", "Testing", "Prove your code works, and keep it working.", [
        "pytest basics",
        "Fixtures",
        "Parametrised tests",
        "Mocking with unittest.mock",
        "Coverage with pytest-cov",
        "Test-driven development",
      ]),
      mod("dsa", "Data structures & algorithms", "Pass the technical interview.", [
        "Big-O notation",
        "Hash maps and sets in practice",
        "Stacks and queues (collections.deque)",
        "Linked lists",
        "Trees, BFS and DFS",
        "Sorting and binary search",
        "Recursion",
        "Heaps with heapq",
      ]),
      mod("data", "Data with pandas", "Load, clean and summarise a dataset.", [
        "NumPy arrays",
        "pandas Series and DataFrames",
        "Cleaning: missing values and types",
        "Filtering, groupby and merge",
        "Charts with matplotlib",
      ]),
    ],
    [
      mod("tooling", "Tooling & Git", "Work in a codebase the way a team does.", [
        "Git: commit, branch, merge, rebase",
        "GitHub: pull requests and code review",
        "pyproject.toml, and uv or Poetry",
        "Linting with Ruff, and pre-commit hooks",
        "The logging module",
        "Debugging with breakpoint() and pdb",
      ]),
      mod("http", "HTTP & APIs", "Talk to other services, and design your own.", [
        "HTTP methods, headers and status codes",
        "Calling APIs with requests or httpx",
        "REST design",
        "Auth basics: API keys and tokens",
        "Scraping with BeautifulSoup",
      ]),
      mod("databases", "Databases & SQL", "Store data properly and query it fast.", [
        "SQL: SELECT, WHERE, JOIN, GROUP BY",
        "sqlite3",
        "PostgreSQL with psycopg",
        "The SQLAlchemy ORM",
        "Migrations with Alembic",
        "Indexes and transactions",
      ]),
      mod("fastapi", "FastAPI", "Build a production-shaped API.", [
        "A first app, and routing",
        "Path and query parameters",
        "Request bodies with Pydantic",
        "Response models and status codes",
        "Dependency injection",
        "A database with SQLAlchemy or SQLModel",
        "Auth with OAuth2 and JWT",
        "Background tasks",
        "Testing with TestClient",
        "Middleware and CORS",
      ]),
      mod("django", "Django basics", "Know the other framework job posts ask for.", [
        "Projects, apps and settings",
        "Models and the Django ORM",
        "Views, URLs and templates",
        "The admin",
        "Django REST Framework",
      ]),
      mod("shipping", "Shipping it", "Get your code running somewhere other than your laptop.", [
        "Docker basics and a Dockerfile",
        "Config and secrets per environment",
        "CI with GitHub Actions",
        "Deploy an API (Render, Railway or Fly.io)",
      ]),
      mod("projects", "Portfolio projects", "Proof you can build, for your CV.", [
        "A command-line tool",
        "A web scraper that saves to a database",
        "A REST API with FastAPI and PostgreSQL",
        "Tests and CI for that API",
        "Deploy it and write a README",
      ]),
    ],
  ],
);

// ---------------------------------------------------------------- JavaScript

const JAVASCRIPT = build(
  "javascript",
  {
    name: "JavaScript",
    mark: "JS",
    tagline: "Node.js on the server, TypeScript, and the web.",
    colour: "var(--lang-javascript)",
  },
  [
    [
      mod("setup", "Setup & tooling", "Run JavaScript outside the browser.", [
        "Install Node.js (with nvm) and npm",
        "Run files with node, and use the REPL",
        "npm init, package.json and scripts",
        "ESLint and Prettier",
        "The browser console and DevTools",
      ]),
      mod("basics", "Variables & types", "Hold data, and know what JavaScript does to it.", [
        "let, const, and why not var",
        "Primitives: string, number, boolean, null, undefined",
        "Template literals and string methods",
        "Type coercion, and == vs ===",
        "typeof and checking types",
        "Numbers, NaN and floating-point surprises",
      ]),
      mod("control", "Control flow", "Make decisions and repeat work.", [
        "if / else and the ternary",
        "switch",
        "for, while and do...while",
        "for...of vs for...in",
        "Truthy and falsy values",
        "Optional chaining ?. and nullish ??",
      ]),
      mod("functions", "Functions", "Write functions the way modern JavaScript does.", [
        "Declarations vs expressions",
        "Arrow functions",
        "Default and rest parameters",
        "Scope, hoisting and the temporal dead zone",
        "Closures",
        "Higher-order functions and callbacks",
      ]),
      mod("collections", "Arrays & objects", "Shape and transform data.", [
        "map, filter and reduce",
        "find, some, every and includes",
        "Sorting arrays",
        "Objects: keys, values and entries",
        "Destructuring",
        "Spread and rest",
        "Map and Set",
        "JSON.parse and JSON.stringify",
      ]),
    ],
    [
      mod("errors", "Error handling", "Fail well, in sync and async code.", [
        "try / catch / finally",
        "throw and Error objects",
        "Custom error classes",
        "Errors in async code",
        "Error-first callbacks in Node",
        "Unhandled rejections and uncaught exceptions",
      ]),
      mod("oop", "Objects, this & classes", "Understand this, prototypes and classes.", [
        "How this is bound",
        "call, apply and bind",
        "Prototypes and the prototype chain",
        "Classes, constructors and extends",
        "Getters, setters and static members",
        "Private fields with #",
      ]),
      mod("async", "Asynchronous JavaScript", "Stop guessing what runs when.", [
        "The event loop and the call stack",
        "Callbacks",
        "Promises: then and catch",
        "async and await",
        "Promise.all, allSettled and race",
        "Microtasks vs macrotasks",
        "Timers: setTimeout and setInterval",
      ]),
      mod("modules", "Modules & npm", "Split code into files and use other people's.", [
        "ES modules: import and export",
        "CommonJS: require and module.exports",
        "Default vs named exports",
        "npm packages and semver",
        "dependencies vs devDependencies, and the lockfile",
      ]),
      mod("node-core", "Node.js core", "Use the platform without a framework.", [
        "fs and fs/promises",
        "path and url",
        "process, argv and environment variables",
        "Events and EventEmitter",
        "Streams and pipes",
        "Buffers",
      ]),
    ],
    [
      mod("typescript", "TypeScript", "Types most JavaScript jobs now expect.", [
        "Basic types and inference",
        "Interfaces and type aliases",
        "Union types and narrowing",
        "Generics",
        "Utility types: Partial, Pick, Omit, Record",
        "tsconfig, and compiling",
        "Typing Node code with @types/node",
      ]),
      mod("testing", "Testing", "Prove your code works, and keep it working.", [
        "Vitest or Jest basics",
        "Assertions and matchers",
        "Mocks and spies",
        "Testing async code",
        "Testing HTTP endpoints with Supertest",
        "Coverage",
      ]),
      mod("http", "HTTP & the web", "Know what a request really is.", [
        "HTTP methods, headers and status codes",
        "The built-in http module",
        "fetch in Node",
        "REST principles",
        "CORS",
        "Cookies and sessions",
      ]),
      mod("dsa", "Data structures & algorithms", "Pass the technical interview.", [
        "Big-O notation",
        "Hash maps with objects and Map",
        "Stacks and queues",
        "Linked lists",
        "Trees, BFS and DFS",
        "Sorting and binary search",
        "Recursion",
      ]),
    ],
    [
      mod("tooling", "Tooling & Git", "Work in a codebase the way a team does.", [
        "Git: commit, branch, merge, rebase",
        "GitHub: pull requests and code review",
        "Debugging Node with the inspector",
        "Logging with pino",
        "Environment config with dotenv",
      ]),
      mod("express", "Express", "Build a production-shaped API.", [
        "Routing and route parameters",
        "Middleware",
        "Request validation with zod",
        "Error-handling middleware",
        "Routers and project structure",
        "Serving static files",
        "Request logging",
      ]),
      mod("databases", "Databases & SQL", "Store data properly and query it fast.", [
        "SQL: SELECT, WHERE, JOIN, GROUP BY",
        "PostgreSQL with pg",
        "An ORM: Prisma or Drizzle",
        "Migrations",
        "MongoDB and Mongoose basics",
        "Indexes and transactions",
      ]),
      mod("auth", "Auth & security", "Keep users and their data safe.", [
        "Hashing passwords with bcrypt",
        "JWT access tokens",
        "Sessions and cookies",
        "OWASP basics: injection, XSS, CSRF",
        "Rate limiting and helmet",
      ]),
      mod("realtime", "Real-time & background work", "Go past request and response.", [
        "WebSockets with socket.io",
        "Caching with Redis",
        "Background jobs with BullMQ",
        "Scheduled jobs",
      ]),
      mod("shipping", "Shipping it", "Get your code running somewhere other than your laptop.", [
        "Docker for Node apps",
        "CI with GitHub Actions",
        "Deploy (Render, Railway, Fly.io or Vercel)",
        "Process managers and graceful shutdown",
      ]),
      mod("projects", "Portfolio projects", "Proof you can build, for your CV.", [
        "A command-line tool",
        "A REST API with Express and PostgreSQL",
        "Sign-up and login with hashed passwords and JWT",
        "A real-time chat with WebSockets",
        "Tests, CI, and a deployed link",
      ]),
    ],
  ],
);

// ---------------------------------------------------------------- Java

const JAVA = build(
  "java",
  {
    name: "Java",
    mark: "Jv",
    tagline: "Enterprise backends with Spring Boot, Android, big systems.",
    colour: "var(--lang-java)",
  },
  [
    [
      mod("setup", "Setup & tooling", "Compile and run Java the way teams do.", [
        "Install a JDK (17 or 21 LTS)",
        "IntelliJ IDEA",
        "javac, java and the JVM",
        "A first class and its main method",
        "jshell for trying things",
        "Maven or Gradle basics",
      ]),
      mod("basics", "Variables & types", "Hold data in a statically typed language.", [
        "Primitives: int, long, double, boolean, char",
        "Strings and StringBuilder",
        "var and type inference",
        "Operators and casting",
        "Wrapper classes and autoboxing",
        "final and constants",
      ]),
      mod("control", "Control flow", "Make decisions and repeat work.", [
        "if / else",
        "switch statements and switch expressions",
        "for, enhanced for, while and do-while",
        "break, continue and labels",
        "The ternary operator",
      ]),
      mod("methods", "Methods", "Break a program into small, reusable pieces.", [
        "Declaring methods and return types",
        "Parameters, and pass-by-value",
        "Overloading",
        "static vs instance methods",
        "Varargs",
        "Recursion",
      ]),
      mod("arrays", "Arrays & strings", "Work with sequences and text.", [
        "Arrays: declaring and iterating",
        "Multi-dimensional arrays",
        "The Arrays utility class",
        "String methods",
        "String immutability and the string pool",
        "Text blocks and String.format",
      ]),
    ],
    [
      mod("oop", "Object-oriented programming", "The heart of Java: classes done properly.", [
        "Classes, objects and constructors",
        "Encapsulation and access modifiers",
        "Inheritance and super",
        "Polymorphism and overriding",
        "Abstract classes",
        "Interfaces and default methods",
        "equals, hashCode and toString",
        "Records",
      ]),
      mod("errors", "Exception handling", "Fail well, and know which failures to declare.", [
        "try / catch / finally",
        "Checked vs unchecked exceptions",
        "throw and throws",
        "Custom exceptions",
        "try-with-resources",
        "Exception best practices",
      ]),
      mod("collections", "Collections framework", "Pick the right collection, every time.", [
        "List: ArrayList and LinkedList",
        "Set: HashSet and TreeSet",
        "Map: HashMap and TreeMap",
        "Queue and Deque",
        "Iterators, and changing a collection safely",
        "Comparable and Comparator",
      ]),
      mod("generics", "Generics", "Write type-safe code that works for any type.", [
        "Generic classes and methods",
        "Bounded type parameters",
        "Wildcards: ? extends and ? super",
        "Type erasure",
      ]),
      mod("functional", "Lambdas & streams", "Write modern, declarative Java.", [
        "Functional interfaces",
        "Lambda expressions",
        "Method references",
        "Streams: map, filter, reduce",
        "Collectors and groupingBy",
        "Optional",
      ]),
    ],
    [
      mod("io", "Files, I/O & time", "Read, write and date things correctly.", [
        "Files and Path with java.nio.file",
        "Reading and writing text",
        "JSON with Jackson",
        "Dates and times with java.time",
      ]),
      mod("concurrency", "Concurrency", "Do many things at once, safely.", [
        "Threads and Runnable",
        "synchronized and race conditions",
        "ExecutorService and thread pools",
        "CompletableFuture",
        "Concurrent collections",
        "Virtual threads (Java 21)",
      ]),
      mod("jvm", "Inside the JVM", "Know what happens when your code runs.", [
        "Stack vs heap",
        "Garbage collection basics",
        "Class loading",
        "JIT compilation and performance basics",
        "Memory leaks and profiling",
      ]),
      mod("testing", "Testing", "Prove your code works, and keep it working.", [
        "JUnit 5 basics",
        "Assertions and the test lifecycle",
        "Parameterised tests",
        "Mocking with Mockito",
        "Coverage with JaCoCo",
        "Test-driven development",
      ]),
      mod("dsa", "Data structures & algorithms", "Pass the technical interview.", [
        "Big-O notation",
        "Arrays and HashMaps in practice",
        "Stacks, queues and linked lists",
        "Trees, BSTs and traversal",
        "Graphs: BFS and DFS",
        "Sorting and binary search",
        "Dynamic programming basics",
      ]),
    ],
    [
      mod("tooling", "Build tools & Git", "Work in a codebase the way a team does.", [
        "Git: commit, branch, merge, rebase",
        "GitHub: pull requests and code review",
        "Maven: dependencies, lifecycle and plugins",
        "Gradle basics",
        "Logging with SLF4J and Logback",
        "Debugging in IntelliJ",
      ]),
      mod("databases", "Databases & JPA", "Store data properly and query it fast.", [
        "SQL: SELECT, WHERE, JOIN, GROUP BY",
        "JDBC and PreparedStatement",
        "Connection pools (HikariCP)",
        "JPA and Hibernate",
        "Entity relationships",
        "Transactions",
        "Migrations with Flyway",
      ]),
      mod("spring", "Spring Boot", "Build the backend most Java jobs run on.", [
        "Spring Initializr and project structure",
        "Dependency injection and beans",
        "REST controllers",
        "Path variables, query params and request bodies",
        "Validation with @Valid",
        "Spring Data JPA repositories",
        "Errors with @ControllerAdvice",
        "Configuration and profiles",
        "Spring Security and JWT",
        "Testing with @SpringBootTest and MockMvc",
      ]),
      mod("shipping", "Shipping it", "Get your code running somewhere other than your laptop.", [
        "Packaging a runnable jar",
        "Docker for Java apps",
        "CI with GitHub Actions",
        "Health checks with Actuator",
      ]),
      mod("projects", "Portfolio projects", "Proof you can build, for your CV.", [
        "A console app (a library or bank system)",
        "A REST API with Spring Boot and PostgreSQL",
        "Auth with Spring Security",
        "Tests with JUnit and Mockito",
        "Deploy it and write a README",
      ]),
    ],
  ],
);

// ---------------------------------------------------------------- Rust

const RUST = build(
  "rust",
  {
    name: "Rust",
    mark: "Rs",
    tagline: "Fast, safe systems, CLIs, and backends without a garbage collector.",
    colour: "var(--lang-rust)",
  },
  [
    [
      mod("setup", "Setup & Cargo", "Build and run Rust the way everyone does.", [
        "Install with rustup",
        "cargo new, build and run",
        "Cargo.toml and crates.io",
        "rustfmt and clippy",
        "rust-analyzer in your editor",
      ]),
      mod("basics", "Variables & types", "Hold data, and let the compiler help.", [
        "let, mut and shadowing",
        "Scalar types: integers, floats, bool, char",
        "Tuples and arrays",
        "Constants and statics",
        "Type annotations and inference",
        "Casting with as, and integer overflow",
      ]),
      mod("control", "Control flow", "Make decisions and repeat work, as expressions.", [
        "if as an expression",
        "loop, while and for",
        "Ranges",
        "break with a value, and loop labels",
        "match basics",
      ]),
      mod("functions", "Functions", "Statements, expressions and returning values.", [
        "fn, parameters and return values",
        "Statements vs expressions",
        "Comments and doc comments",
        "Printing and formatting with println!",
      ]),
      mod("ownership", "Ownership & borrowing", "The idea that makes Rust Rust.", [
        "The three ownership rules",
        "Move vs Copy",
        "References and borrowing",
        "Mutable references and the borrow rules",
        "Slices: &str and &[T]",
        "String vs &str",
        "Stack vs heap",
      ]),
    ],
    [
      mod("structs", "Structs, enums & matching", "Model data so invalid states can't exist.", [
        "Structs and impl blocks",
        "Methods and associated functions",
        "Enums that carry data",
        "Option<T>",
        "Pattern matching with match",
        "if let and let else",
      ]),
      mod("errors", "Error handling", "Fail well, without exceptions.", [
        "panic! vs recoverable errors",
        "Result<T, E>",
        "The ? operator",
        "unwrap and expect, and when they're fine",
        "Custom error types",
        "thiserror and anyhow",
      ]),
      mod("collections", "Collections", "Vectors, strings and maps.", [
        "Vec<T>",
        "String and UTF-8",
        "HashMap and the entry API",
        "HashSet and BTreeMap",
        "VecDeque",
      ]),
      mod("traits", "Generics & traits", "Share behaviour across types.", [
        "Generic functions and structs",
        "Defining and implementing traits",
        "Trait bounds and where clauses",
        "derive: Debug, Clone, PartialEq",
        "Display, From/Into and Default",
        "impl Trait vs dyn Trait",
      ]),
      mod("lifetimes", "Lifetimes", "Tell the compiler how long references live.", [
        "Why lifetimes exist",
        "Lifetime annotations in functions",
        "Lifetimes in structs",
        "Elision rules",
        "'static",
      ]),
      mod("modules", "Modules & crates", "Organise a real project.", [
        "mod, pub and use",
        "Files and the module tree",
        "Library vs binary crates",
        "Workspaces",
        "Adding and choosing dependencies",
      ]),
    ],
    [
      mod("iterators", "Closures & iterators", "Write fast, expressive data pipelines.", [
        "Closures, and Fn, FnMut, FnOnce",
        "The Iterator trait",
        "Adapters: map, filter, collect",
        "Writing your own iterator",
        "Zero-cost abstractions",
      ]),
      mod("smart-pointers", "Smart pointers", "Share and mutate data when the borrow rules aren't enough.", [
        "Box<T>",
        "Rc<T> and reference counting",
        "RefCell<T> and interior mutability",
        "Weak<T>",
        "Deref and Drop",
      ]),
      mod("concurrency", "Concurrency", "Fearless concurrency, in practice.", [
        "Threads and spawn",
        "move closures",
        "Channels with mpsc",
        "Mutex and Arc",
        "Send and Sync",
      ]),
      mod("async", "Async Rust", "Handle thousands of connections.", [
        "Futures, async and await",
        "The Tokio runtime",
        "Spawning tasks",
        "Async I/O",
        "select! and timeouts",
      ]),
      mod("testing", "Testing", "Prove your code works, and keep it working.", [
        "Unit tests and #[cfg(test)]",
        "Integration tests",
        "Doc tests",
        "assert!, assert_eq! and should_panic",
        "Running and filtering cargo test",
      ]),
      mod("dsa", "Data structures & algorithms", "Pass the technical interview, in Rust.", [
        "Big-O notation",
        "Vec and HashMap in practice",
        "Stacks and queues",
        "Linked lists, and why they're hard in Rust",
        "Trees with Box and Option",
        "Sorting and binary search",
        "BFS and DFS",
      ]),
    ],
    [
      mod("tooling", "Ecosystem & Git", "The crates and habits every Rust team uses.", [
        "Git: commit, branch, merge, rebase",
        "GitHub: pull requests and code review",
        "serde and serde_json",
        "CLIs with clap",
        "HTTP calls with reqwest",
        "Logging with tracing",
      ]),
      mod("web", "Web APIs with Axum", "Build a production-shaped API.", [
        "Routing and handlers",
        "Extractors: Path, Query and Json",
        "Shared state",
        "Turning errors into responses",
        "Middleware with tower",
        "PostgreSQL with SQLx",
        "Auth with JWT",
      ]),
      mod("advanced", "Macros & unsafe", "Know what's under the hood, and when to reach for it.", [
        "Declarative macros with macro_rules!",
        "What procedural macros are",
        "unsafe, and when it's needed",
        "Calling C with FFI",
      ]),
      mod("shipping", "Shipping it", "Get your code running somewhere other than your laptop.", [
        "Release builds and profiles",
        "Cross-compiling",
        "Multi-stage Docker builds",
        "CI with GitHub Actions: test, clippy, fmt",
      ]),
      mod("projects", "Portfolio projects", "Proof you can build, for your CV.", [
        "A grep-like CLI with clap",
        "A multithreaded web server",
        "A REST API with Axum and SQLx",
        "A contribution to an open-source crate",
        "Deploy it and write a README",
      ]),
    ],
  ],
);

// ---------------------------------------------------------------- Go

const GO = build(
  "go",
  {
    name: "Go",
    mark: "Go",
    tagline: "Cloud services, APIs, tooling and infrastructure.",
    colour: "var(--lang-go)",
  },
  [
    [
      mod("setup", "Setup & tooling", "Build and run Go the way everyone does.", [
        "Install Go, and gopls in your editor",
        "go run and go build",
        "go mod init and go.mod",
        "gofmt and go vet",
        "A Tour of Go, and pkg.go.dev",
      ]),
      mod("basics", "Variables & types", "Hold data in a small, strict language.", [
        "var, := and zero values",
        "Basic types: int, float64, string, bool",
        "Constants and iota",
        "Type conversion",
        "Strings, bytes and runes",
        "fmt and formatting verbs",
      ]),
      mod("control", "Control flow", "Make decisions and repeat work.", [
        "if with a short statement",
        "for: the only loop",
        "switch, and why there's no fallthrough",
        "defer",
        "break, continue and labels",
      ]),
      mod("functions", "Functions", "Go's take on functions.", [
        "Multiple return values",
        "Named return values",
        "Variadic functions",
        "Functions as values, and closures",
        "Recursion",
      ]),
      mod("collections", "Arrays, slices & maps", "Go's everyday data structures.", [
        "Arrays vs slices",
        "make, append, len and cap",
        "Slicing and the backing array",
        "Maps",
        "range",
        "Copying slices, and common gotchas",
      ]),
    ],
    [
      mod("structs", "Structs, methods & pointers", "Model data, Go-style.", [
        "Structs",
        "Pointers",
        "Methods and receivers",
        "Pointer vs value receivers",
        "Embedding, for composition",
        "Struct tags",
      ]),
      mod("interfaces", "Interfaces", "Go's most powerful idea.", [
        "Implicit interfaces",
        "any and the empty interface",
        "Type assertions and type switches",
        "Stringer and common interfaces",
        "io.Reader and io.Writer",
        "Accept interfaces, return structs",
      ]),
      mod("errors", "Error handling", "Errors as values, done well.", [
        "The error type and if err != nil",
        "errors.New and fmt.Errorf",
        "Wrapping errors with %w",
        "errors.Is and errors.As",
        "Custom error types",
        "panic and recover",
      ]),
      mod("packages", "Packages & modules", "Organise a real project.", [
        "Packages and exported names",
        "Project layout",
        "go get and dependencies",
        "internal packages",
        "Versions and go.sum",
      ]),
      mod("generics", "Generics", "Type parameters, and when to skip them.", [
        "Type parameters",
        "Constraints and comparable",
        "Generic data structures",
        "When not to use generics",
      ]),
    ],
    [
      mod("concurrency", "Concurrency", "Goroutines and channels, the reason people pick Go.", [
        "Goroutines",
        "Channels: buffered and unbuffered",
        "select",
        "sync.WaitGroup",
        "sync.Mutex",
        "Worker pools and pipelines",
        "The race detector",
      ]),
      mod("context", "Context & cancellation", "Stop work that's no longer wanted.", [
        "context.Context",
        "WithCancel and WithTimeout",
        "Passing context through calls",
        "Graceful shutdown",
      ]),
      mod("stdlib", "The standard library", "Most of what you need is already there.", [
        "os and files",
        "bufio",
        "encoding/json",
        "time",
        "strings and strconv",
        "Structured logging with log/slog",
      ]),
      mod("testing", "Testing", "Prove your code works, and keep it working.", [
        "go test and _test.go files",
        "Table-driven tests",
        "Subtests",
        "Benchmarks",
        "Testing handlers with httptest",
        "Coverage",
      ]),
      mod("dsa", "Data structures & algorithms", "Pass the technical interview, in Go.", [
        "Big-O notation",
        "Slices and maps in practice",
        "Stacks, queues and linked lists",
        "Trees and graphs: BFS and DFS",
        "Sorting with the slices package, and binary search",
        "Heaps with container/heap",
      ]),
    ],
    [
      mod("tooling", "Tooling & Git", "Work in a codebase the way a team does.", [
        "Git: commit, branch, merge, rebase",
        "GitHub: pull requests and code review",
        "golangci-lint",
        "Debugging with Delve",
        "Makefiles for common tasks",
      ]),
      mod("http", "HTTP & web servers", "Build a production-shaped API.", [
        "net/http: handlers and ServeMux",
        "Routing patterns (Go 1.22+)",
        "JSON request and response bodies",
        "Middleware",
        "A router: chi or gin",
        "Validation and error responses",
        "Auth: bcrypt and JWT",
      ]),
      mod("databases", "Databases & SQL", "Store data properly and query it fast.", [
        "SQL: SELECT, WHERE, JOIN, GROUP BY",
        "database/sql",
        "PostgreSQL with pgx",
        "sqlc or GORM",
        "Migrations with golang-migrate",
        "Transactions and connection pools",
      ]),
      mod("shipping", "Shipping it", "Get your code running somewhere other than your laptop.", [
        "Static binaries and cross-compiling",
        "Multi-stage Docker builds",
        "CI with GitHub Actions",
        "Config from the environment",
        "gRPC basics",
      ]),
      mod("projects", "Portfolio projects", "Proof you can build, for your CV.", [
        "A CLI tool with cobra",
        "A concurrent web scraper",
        "A REST API with PostgreSQL",
        "A URL shortener or chat with WebSockets",
        "Tests, CI and a deployed link",
      ]),
    ],
  ],
);

export const DEV_LANGUAGES: Record<DevLanguageKey, DevLanguage> = {
  python: PYTHON,
  javascript: JAVASCRIPT,
  java: JAVA,
  rust: RUST,
  go: GO,
};

export function isDevLanguage(value: string): value is DevLanguageKey {
  return (DEV_LANGUAGE_KEYS as readonly string[]).includes(value);
}

/** Every module of a language, in roadmap order. */
export function modulesOf(language: DevLanguageKey): DevModule[] {
  return DEV_LANGUAGES[language].tiers.flatMap((tier) => tier.modules);
}

export function findModule(language: DevLanguageKey, moduleId: string): DevModule | null {
  return modulesOf(language).find((module) => module.id === moduleId) ?? null;
}

/** Every topic id of a language. */
export function topicIdsOf(language: DevLanguageKey): string[] {
  return modulesOf(language).flatMap((module) => module.topics.map((topic) => topic.id));
}

/** The language a stored topic id belongs to, if it still exists. */
export function languageOfTopic(topicId: string): DevLanguageKey | null {
  const key = topicId.split(".")[0];
  if (!isDevLanguage(key)) return null;
  return topicIdsOf(key).includes(topicId) ? key : null;
}

export type DevProgress = {
  done: number;
  total: number;
  /** 0 to 1. */
  ratio: number;
};

export function progressOf(topics: readonly DevTopic[], checked: ReadonlySet<string>): DevProgress {
  const done = topics.filter((topic) => checked.has(topic.id)).length;
  return { done, total: topics.length, ratio: topics.length ? done / topics.length : 0 };
}

export function languageProgress(language: DevLanguageKey, checked: ReadonlySet<string>): DevProgress {
  return progressOf(
    modulesOf(language).flatMap((module) => module.topics),
    checked,
  );
}

/** The first module with a topic still open: where to pick up. Null once every one is done. */
export function nextModule(language: DevLanguageKey, checked: ReadonlySet<string>): DevModule | null {
  return modulesOf(language).find((module) => module.topics.some((topic) => !checked.has(topic.id))) ?? null;
}

/** The longest note one entry keeps. */
export const DEV_NOTE_MAX = 4000;

/** Prompts for the note box, one a day, so it doesn't ask the same thing every time. */
export const DEV_NOTE_PROMPTS = [
  "What clicked today?",
  "What did you build, fix or figure out?",
  "Explain it as if to yourself a month ago.",
  "What surprised you?",
  "What would you look up again? Write the answer here.",
  "A snippet, a gotcha, a rule of thumb.",
] as const;
