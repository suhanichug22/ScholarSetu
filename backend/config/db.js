import mongoose from 'mongoose'

function safeDiagnosticToken(value) {
  return Number.isSafeInteger(value) ||
    (typeof value === 'string' && /^[A-Za-z][A-Za-z0-9_]{0,79}$/.test(value))
    ? value
    : undefined
}

function errorDetails(error) {
  return {
    name: safeDiagnosticToken(error?.name),
    code: safeDiagnosticToken(error?.code),
    causeCode: safeDiagnosticToken(error?.cause?.code),
  }
}

export default async function connectDB() {
  if (!process.env.MONGO_URI) {
    console.error('MongoDB connection failed. MONGO_URI is missing.')
    process.exit(1)
  }

  try {
    await mongoose.connect(process.env.MONGO_URI, {
      dbName: 'scholarsetu_db',
      serverSelectionTimeoutMS: 10000,
    })
    console.log('MongoDB connected successfully')
    console.log(`Connected database: ${mongoose.connection.name}`)
  } catch (error) {
    // Driver messages and topology objects can contain connection details.
    const servers = error.reason?.servers
    const memberErrors = servers instanceof Map
      ? [...servers.values()].filter((server) => server.error).map((server) => errorDetails(server.error))
      : []
    console.error('MongoDB connection failed.', JSON.stringify({
      ...errorDetails(error),
      topology: safeDiagnosticToken(error.reason?.type),
      memberErrors,
    }))
    process.exit(1)
  }
}
