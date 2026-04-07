import Fastify from 'fastify'
import { GoogleGenerativeAI } from '@google/generative-ai'
import dotenv from 'dotenv'
import * as cheerio from 'cheerio'

dotenv.config()

const fastify = Fastify({
  logger: true
})

// Initialize Google Generative AI
// Using Gemini 2.5 Flash - the standard stable model for 2026
const API_KEY = process.env.GEMINI_API_KEY || ''
const genAI = new GoogleGenerativeAI(API_KEY)

// Declare a route
fastify.get('/', async (request, reply) => {
  return { hello: 'world', project: 'gemini-rnd' }
})

// R&D: Extract VC companies data from direct HTML
fastify.post('/extractor/vc-companies', async (request, reply) => {
  const { html } = request.body as { html?: string }

  if (!html) {
    return reply.status(400).send({ error: 'HTML content is required' })
  }

  try {
    // 1. Simple parse to reduce tokens (removing script/style tags)
    const $ = cheerio.load(html)
    $('script, style, nav, footer').remove()
    const pageText = $('body').text().replace(/\s+/g, ' ').trim()

    // 2. Prepare Prompt for Gemini
    const prompt = `
      Extract a list of portfolio companies from the following Venture Capital (VC) HTML content.
      For each company, extract these fields:
      - company_name
      - company_logo (URL if available)
      - company_address
      - company_description
      - company_website
      - company_linkedin
      - detail_page_url (if available, make sure using relative path  same domain)

      Return the data as a JSON array of objects. Use empty strings if data is not available.
      Content: ${pageText.substring(0, 30000)}
    `

    // 3. Call Gemini
    const jsonModel = genAI.getGenerativeModel({ 
      model: 'gemini-2.5-flash',
      generationConfig: { responseMimeType: 'application/json' }
    })

    const result = await jsonModel.generateContent(prompt)
    const response = await result.response
    const extractedData = JSON.parse(response.text())
    
    return { 
      success: true, 
      message: "Success extract data company",
      data: extractedData,
      meta: {
        total: extractedData?.length || 0
      }
    }
  } catch (error: any) {
    fastify.log.error(error)
    return reply.status(500).send({ 
      error: 'Failed to extract company data', 
      details: error.message 
    })
  }
})

/**
 * Run the server!
 */
const start = async () => {
  try {
    await fastify.listen({ port: 3000, host: '0.0.0.0' })
  } catch (err) {
    fastify.log.error(err)
    process.exit(1)
  }
}
start()
