'use client';

import { useState, useRef, useEffect } from 'react';
import { useChat } from '@ai-sdk/react';

export default function ChatWindow() {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Using 'as any' because this specific version of the SDK has different property names
  const { messages, sendMessage, status } = useChat({
    maxSteps: 5
  } as any) as any;

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || (status !== 'ready' && status !== 'error' && status !== undefined)) return;

    const userText = input;
    setInput('');

    if (typeof sendMessage === 'function') {
      await sendMessage({ text: userText });
    }
  };

  return (
    <div
      className="flex flex-col items-center h-screen bg-[#f8f9fa] text-black relative overflow-hidden"
      style={{ backgroundImage: `url("/doodle-bg.jpg")`, backgroundSize: 'cover', backgroundPosition: 'center' }}
    >

      {/* Top Right Logo Area (Hidden on small screens) */}
      <div className="absolute top-6 right-8 hidden md:flex items-center gap-3">
        <img src="/logo.png" alt="VoloAi" className="h-20 object-contain" onError={(e) => e.currentTarget.style.display = 'none'} />
      </div>

      <div className="w-full max-w-3xl flex-shrink-0 p-3 md:p-4 text-center bg-[#c85103] text-white rounded-none md:rounded-t-lg shadow-md md:mt-4 z-10">
        <h1 className="text-lg md:text-xl font-bold">VoloAI Flight Booking Agent</h1>
      </div>

      <div className="flex-grow w-full max-w-3xl p-3 md:p-4 overflow-y-auto bg-white/95 backdrop-blur md:border-x border-gray-200 shadow-sm flex flex-col z-10">
        {messages.length === 0 ? (
          <p className="text-center text-gray-400 mt-10">Hello! I'm VoloAI. Where are we flying today?</p>
        ) : (
          messages.map((m: any) => (
            <div key={m.id} className={`mb-6 p-4 max-w-[85%] ${m.role === 'user' ? 'bg-[#fae8dd] ml-auto text-right rounded-2xl rounded-br-sm' : 'bg-white border border-gray-200 mr-auto text-left shadow-sm rounded-2xl rounded-bl-sm'}`}>
              <strong className="block text-xs font-bold text-gray-400 mb-2 uppercase tracking-wide">
                {m.role === 'user' ? 'You' : 'VoloAI'}
              </strong>

              <div className="whitespace-pre-wrap text-[15px] leading-relaxed">
                {m.parts && m.parts.length > 0 ? m.parts.map((part: any, index: number) => {

                  // --- 1. RENDER TEXT ---
                  if (part.type === 'text') {
                    if (!part.text || part.text.trim() === '') return null;

                    let formattedText = part.text
                      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                      .replace(/### (.*?)\n/g, '<h3 class="font-bold text-lg mt-2">$1</h3>')
                      .replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2" target="_blank" class="text-blue-600 underline font-bold">$1</a>')
                      .replace(/\n/g, '<br />');
                    return <span key={index} dangerouslySetInnerHTML={{ __html: formattedText }} />;
                  }

                  // --- 2. RENDER THE BC UI CARDS ---
                  if (part.type === 'tool-search_flights') {
                    if (part.state !== 'output-available') {
                      return (
                        <div key={part.toolCallId} className="mt-3 p-3 bg-orange-50 border border-orange-100 rounded-xl text-[#c85103] animate-pulse flex items-center gap-3">
                          <span className="w-5 h-5 border-2 border-[#c85103] border-t-transparent rounded-full animate-spin"></span>
                          Searching live GDS availability...
                        </div>
                      );
                    }

                    const flights = part.output?.flightsFound || part.output || [];
                    const flightArray = Array.isArray(flights) ? flights : [];

                    return (
                      <div key={part.toolCallId} className="mt-4 flex flex-col gap-4">
                        {flightArray.length > 0 ? (
                          flightArray.map((flight: any, fIndex: number) => (
                            <div
                              key={fIndex}
                              onClick={() => sendMessage({ text: `I want to book the flight on ${flight.airline} for $${flight.price}. What details do you need from me?` })}
                              className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm flex flex-col gap-4 text-left hover:-translate-y-1 hover:shadow-lg hover:border-[#c85103] cursor-pointer transition-all duration-200 group"
                            >

                              {/* Outbound */}
                              <div className="flex flex-row justify-between items-center">
                                <div className="flex flex-col">
                                  <span className="font-bold text-lg text-gray-800 flex items-center gap-2">
                                    ➡️ {flight.airline}
                                  </span>
                                  <span className="text-gray-600 text-sm font-medium mt-1">
                                    {flight.orig_city} ➔ {flight.dest_city}
                                  </span>
                                  <span className="text-xs text-gray-500 mt-1">
                                    Departs: {flight.depart_time?.replace('T', ' ')} • Duration: {flight.duration?.replace('PT', '').toLowerCase() || 'N/A'}
                                  </span>
                                </div>
                                <div className="flex flex-col items-end border-l pl-5 border-gray-100 min-w-[90px]">
                                  <span className="font-bold text-2xl text-[#c85103] group-hover:scale-110 transition-transform">${flight.price}</span>
                                </div>
                              </div>

                              {/* Return (if applicable) */}
                              {flight.is_roundtrip && (
                                <div className="flex flex-row justify-between items-center pt-4 border-t border-gray-100">
                                  <div className="flex flex-col">
                                    <span className="font-bold text-lg text-gray-800 flex items-center gap-2">
                                      ⬅️ {flight.ret_operating_carrier || flight.airline} <span className="text-gray-400 font-normal">(Return)</span>
                                    </span>
                                    <span className="text-gray-600 text-sm font-medium mt-1">
                                      {flight.ret_orig_city || flight.dest_city} ➔ {flight.ret_dest_city || flight.orig_city}
                                    </span>
                                    <span className="text-xs text-gray-500 mt-1">
                                      Departs: {flight.return_depart_time?.replace('T', ' ')} • Duration: {flight.ret_duration?.replace('PT', '').toLowerCase() || 'N/A'}
                                    </span>
                                  </div>
                                </div>
                              )}
                            </div>
                          ))
                        ) : (
                          <div className="text-[#c85103] p-3 bg-orange-50 border border-orange-100 rounded-xl">No flights found. Please try a different route or dates.</div>
                        )}
                      </div>
                    );
                  }

                  // --- 3. RENDER THE BOOKING SUCCESS UI ---
                  if (part.type === 'tool-book_flight') {
                    if (part.state !== 'output-available') {
                      return (
                        <div key={part.toolCallId} className="mt-3 p-3 bg-green-50 border border-green-200 rounded-xl text-green-700 animate-pulse flex items-center gap-3">
                          <span className="w-5 h-5 border-2 border-green-600 border-t-transparent rounded-full animate-spin"></span>
                          Securing your booking and generating Stripe link...
                        </div>
                      );
                    }

                    const bcHtml = (part.output?.businessCentralResponse || part.output?.message || '')
                      .replace(/<a(.*?)>(.*?)Click Here to Pay via Stripe(.*?)<\/a>/gi, '<a$1 target="_blank" class="text-blue-600 underline font-bold text-2xl block mt-4 animate-bounce">$2Click Here to Pay via Stripe$3</a>')
                      .replace(/(?<!<a.*?>)Click Here to Pay via Stripe/gi, '<a href="#" target="_blank" class="text-blue-600 underline font-bold text-2xl block mt-4 animate-bounce">Click Here to Pay via Stripe</a>');

                    return (
                      <div key={part.toolCallId} className="mt-4 p-5 bg-green-50 border border-green-200 rounded-xl shadow-sm">
                        <h3 className="font-bold text-green-800 text-xl mb-3">Booking Submitted Successfully! 🎉</h3>
                        <div
                          className="text-gray-800 text-sm leading-relaxed"
                          dangerouslySetInnerHTML={{ __html: bcHtml }}
                        />
                      </div>
                    );
                  }

                  return null;
                }) : (
                  <span dangerouslySetInnerHTML={{
                    __html: (m.content || '')
                      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                      .replace(/### (.*?)\n/g, '<h3 class="font-bold text-lg mt-2">$1</h3>')
                      .replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2" target="_blank" class="text-blue-600 underline font-bold">$1</a>')
                      .replace(/\n/g, '<br />')
                  }} />
                )}
              </div>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="w-full max-w-3xl p-3 md:p-4 bg-white border-t md:border border-gray-200 md:rounded-b-lg shadow-md md:mb-4 flex-shrink-0 z-10">
        <form onSubmit={handleFormSubmit} className="flex gap-3 items-end">
          <textarea
            className="flex-grow p-4 bg-gray-100 border-none rounded-2xl text-black outline-none focus:ring-2 focus:ring-[#c85103] transition-all resize-none shadow-inner"
            rows={2}
            value={input}
            placeholder="Type your message or confirm an option..."
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleFormSubmit(e as any);
              }
            }}
          />
          <button
            type="submit"
            disabled={status !== 'ready' && status !== 'error' && status !== undefined || !input.trim()}
            className="p-4 bg-[#c85103] text-white rounded-full hover:bg-[#a64302] disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors shadow-md flex items-center justify-center mb-1"
          >
            {status === 'streaming' || status === 'submitted' ? (
              <span className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-6 h-6 -ml-1">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
              </svg>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}