import { useState, useEffect, useRef } from 'react';
import { supportService } from '../../services/supportService';
import { Send, Bot, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const Chat = () => {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    loadChatHistory();
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const loadChatHistory = async () => {
    const history = await supportService.getChatHistory();
    setMessages(history);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!inputMessage.trim() || sending) return;

    const userMessage = {
      id: Date.now(),
      message: inputMessage,
      sender: 'user',
      timestamp: new Date().toISOString(),
    };

    setMessages([...messages, userMessage]);
    setInputMessage('');
    setSending(true);

    try {
      const botResponse = await supportService.sendChatMessage(inputMessage);
      setMessages((prev) => [...prev, botResponse]);
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setSending(false);
    }
  };

  const formatTime = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString('es-CL', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="space-y-6">
      {/* Info Header */}
      <div className="card bg-gradient-to-r from-blue-50 to-blue-100">
        <div className="flex items-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-600">
            <Bot className="h-6 w-6 text-white" />
          </div>
          <div className="ml-4">
            <h2 className="text-xl font-semibold text-gray-900">
              Chat de Soporte en Vivo
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              Un agente responderá tu consulta a la brevedad
            </p>
          </div>
          <div className="ml-auto flex items-center">
            <span className="mr-2 h-2 w-2 rounded-full bg-green-500"></span>
            <span className="text-sm text-gray-600">En línea</span>
          </div>
        </div>
      </div>

      {/* Chat Container */}
      <div className="card flex flex-col" style={{ height: '600px' }}>
        {/* Messages Area */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {messages.length === 0 ? (
            <div className="flex h-full items-center justify-center text-gray-500">
              <div className="text-center">
                <Bot className="mx-auto h-12 w-12 text-gray-300" />
                <p className="mt-4">¡Hola! ¿En qué puedo ayudarte hoy?</p>
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${
                  msg.sender === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`flex max-w-[70%] items-start space-x-2 ${
                    msg.sender === 'user' ? 'flex-row-reverse space-x-reverse' : ''
                  }`}
                >
                  {/* Avatar */}
                  <div
                    className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full ${
                      msg.sender === 'user'
                        ? 'bg-primary-600'
                        : 'bg-gray-200'
                    }`}
                  >
                    {msg.sender === 'user' ? (
                      <User className="h-4 w-4 text-white" />
                    ) : (
                      <Bot className="h-4 w-4 text-gray-600" />
                    )}
                  </div>

                  {/* Message Bubble */}
                  <div>
                    <div
                      className={`rounded-lg px-4 py-2 ${
                        msg.sender === 'user'
                          ? 'bg-primary-600 text-white'
                          : 'bg-gray-100 text-gray-900'
                      }`}
                    >
                      <p className="text-sm">{msg.message}</p>
                    </div>
                    <span className="mt-1 block text-xs text-gray-500">
                      {formatTime(msg.timestamp)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="border-t border-gray-200 p-4">
          <form onSubmit={handleSend} className="flex space-x-2">
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              placeholder="Escribe tu mensaje..."
              disabled={sending}
              className="input-field flex-1"
            />
            <button
              type="submit"
              disabled={sending || !inputMessage.trim()}
              className="btn-primary"
            >
              {sending ? (
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent"></div>
              ) : (
                <Send className="h-5 w-5" />
              )}
            </button>
          </form>
          <p className="mt-2 text-xs text-gray-500">
            Tiempo promedio de respuesta: 15 minutos
          </p>
        </div>
      </div>

      {/* Info Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="card text-center">
          <div className="text-2xl font-bold text-primary-600">24/7</div>
          <p className="mt-1 text-sm text-gray-600">Disponibilidad</p>
        </div>
        <div className="card text-center">
          <div className="text-2xl font-bold text-primary-600">15min</div>
          <p className="mt-1 text-sm text-gray-600">Tiempo de respuesta</p>
        </div>
        <div className="card text-center">
          <div className="text-2xl font-bold text-primary-600">95%</div>
          <p className="mt-1 text-sm text-gray-600">Satisfacción</p>
        </div>
      </div>
    </div>
  );
};
