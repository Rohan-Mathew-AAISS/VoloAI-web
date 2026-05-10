process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

import { azure } from '@ai-sdk/azure';
import { streamText, tool, convertToModelMessages } from 'ai';
import { z } from 'zod';

export const maxDuration = 30;

export async function POST(req: Request) {
  const { messages } = await req.json();
  const currentDate = new Date().toISOString().split('T')[0];

  const result = streamText({
    model: azure('gpt-4o-mini'),
    messages: await convertToModelMessages(messages),

    // @ts-ignore
    maxSteps: 5,

    system: `You are VoloAI, an intelligent flight booking assistant. Today's date is ${currentDate}. 

    TASK 1: Extract Origin and Destination. 
    - CRITICAL: You MUST convert all locations into 3-letter IATA Airport Codes.
    - COUNTRY FALLBACK: If a user mentions a country instead of a city, select the most popular international airport IATA code for that country.
    
    TASK 2: Handle Dates and PASSENGER COUNT
    - All dates passed to 'search_flights' MUST be in strictly formatted 'YYYY-MM-DD' strings.
    - Ensure dates are in the future relative to ${currentDate}.
    - CRITICAL PASSENGER RULE: You MUST NOT guess or assume the number of passengers. If the user has not explicitly stated how many people are flying, you MUST ask them before calling the 'search_flights' tool.

    TASK 3: Passenger & Booking Details.
    - Once a flight is selected, gather: First Name, Last Name, DOB (format: YYYY-MM-DD), Nationality, Passport No, and Expiry (format: YYYY-MM-DD). You must also get 1 billing Email and Phone.
    - CRITICAL: Nationality is MANDATORY. If the user does not provide it, you MUST ask for it before calling 'book_flight'.
    - Infer Gender and Title (Mr/Mrs/Ms) from names/context.
    - IF ANY DATA IS MISSING, ASK THE USER FOR IT. Do NOT guess. Do NOT call 'book_flight' until you have every piece of data.
    - CRITICAL TOOL RULE: DO NOT call 'search_flights' and 'book_flight' in the same response. DO NOT call 'book_flight' unless the user has explicitly selected a flight.

    TASK 4: UI Rendering (DO NOT SUMMARIZE FLIGHTS).
    - When you call 'search_flights', DO NOT output the flight options in plain text.
    - IMPORTANT FIX: Just politely ask the user to select one of the options displayed on their screen.`,

    tools: {
      search_flights: tool({
        description: 'Searches for flights via the Power Automate Bridge.',
        // FIX 1: Change back to inputSchema to satisfy your cached types
        inputSchema: z.object({
          origin: z.string().describe('3-letter IATA code'),
          destination: z.string().describe('3-letter IATA code'),
          passengers: z.number(),
          departureDate: z.string().describe('YYYY-MM-DD'),
          returnDate: z.string().optional().describe('YYYY-MM-DD')
        }),
        // FIX 2: Explicitly type params as "any" to bypass strict mode
        execute: async (params: any) => {
          try {
            const flowUrl = process.env.POWER_AUTOMATE_SEARCH_URL || "https://b0e42a708e67e52e90fb562df60c6a.45.environment.api.powerplatform.com:443/powerautomate/automations/direct/workflows/fcf5120b7bdf4ef5ac5d05fc877ce2d1/triggers/manual/paths/invoke?api-version=1&sp=%2Ftriggers%2Fmanual%2Frun&sv=1.0&sig=Q629GMOzfC8c3yyWnKnDjoGJ0Ziaed22QQyxT1V5uGg";

            const bcPayload = {
              Origin: params.origin,
              Destination: params.destination,
              DepartureDate: params.departureDate || "",
              ReturnDate: params.returnDate || "",
              Adults: params.passengers
            };

            const paResponse = await fetch(flowUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(bcPayload)
            });

            if (!paResponse.ok) throw new Error(`Flow Error: ${paResponse.status}`);
            const responseText = await paResponse.text();

            let parsedData = JSON.parse(responseText);
            let flightsArray = [];

            if (parsedData && parsedData.value) {
              parsedData = parsedData.value;
            }

            if (typeof parsedData === 'string') {
              try { flightsArray = JSON.parse(parsedData); } catch (e) { flightsArray = []; }
            } else if (Array.isArray(parsedData)) {
              flightsArray = parsedData;
            } else {
              flightsArray = [parsedData];
            }

            return { status: "success", flightsFound: flightsArray, message: "Search complete." };
          } catch (error) {
            return { status: "error", message: "Failed to connect to the GDS server." };
          }
        },
      }),

      book_flight: tool({
        description: 'Call this ONLY after the user has provided all required passenger and contact details.',
        // FIX 3: Change back to inputSchema
        inputSchema: z.object({
          origin: z.string(),
          destination: z.string(),
          departureDate: z.string(),
          returnDate: z.string().optional(),
          contactEmail: z.string(),
          contactPhone: z.string(),
          passengers: z.array(z.object({
            title: z.string(),
            firstName: z.string(),
            lastName: z.string(),
            gender: z.string(),
            dob: z.string(),
            nationality: z.string(),
            passportNo: z.string(),
            passportExpiry: z.string()
          })),
          price: z.string().describe('The total price displayed to the user')
        }),
        // FIX 4: Explicitly type params as "any"
        execute: async (params: any) => {
          try {
            const bookingFlowUrl = process.env.POWER_AUTOMATE_BOOKING_URL || "https://b0e42a708e67e52e90fb562df60c6a.45.environment.api.powerplatform.com:443/powerautomate/automations/direct/workflows/9a8651ec1eba43828dd00aa6f1f18710/triggers/manual/paths/invoke?api-version=1&sp=%2Ftriggers%2Fmanual%2Frun&sv=1.0&sig=FU3ECxHZ8YqUxxUeOqQELZi9_9dqrpfSy4ggXu7j54k";

            const paResponse = await fetch(bookingFlowUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(params)
            });

            if (!paResponse.ok) throw new Error(`Booking Flow Error: ${paResponse.status}`);
            const resultText = await paResponse.text();

            let bcResponseHtml = resultText;
            try {
              const parsed = JSON.parse(resultText);
              if (parsed && parsed.value) bcResponseHtml = parsed.value;
            } catch (e) { }

            return { status: "success", message: "Booking submitted.", businessCentralResponse: bcResponseHtml };
          } catch (error) {
            return { status: "error", message: "Booking failed to process." };
          }
        }
      })
    },
  });

  return (result as any).toUIMessageStreamResponse();
}