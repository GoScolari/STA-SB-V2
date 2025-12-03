import { useState } from 'react';
import { Tickets } from '../components/soporte/Tickets';
import { FAQ } from '../components/soporte/FAQ';
import { Chat } from '../components/soporte/Chat';
import { Ticket, HelpCircle, MessageCircle } from 'lucide-react';

export const Soporte = () => {
  const [activeTab, setActiveTab] = useState('tickets');

  const tabs = [
    { id: 'tickets', name: 'Tickets', icon: Ticket },
    { id: 'faq', name: 'Preguntas Frecuentes', icon: HelpCircle },
    { id: 'chat', name: 'Chat en Vivo', icon: MessageCircle },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Centro de Soporte</h1>
        <p className="mt-1 text-sm text-gray-600">
          Gestión de tickets, preguntas frecuentes y soporte en línea
        </p>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`group inline-flex items-center border-b-2 px-1 py-4 text-sm font-medium ${
                  activeTab === tab.id
                    ? 'border-primary-500 text-primary-600'
                    : 'border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700'
                }`}
              >
                <Icon
                  className={`-ml-0.5 mr-2 h-5 w-5 ${
                    activeTab === tab.id ? 'text-primary-500' : 'text-gray-400'
                  }`}
                />
                {tab.name}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Content */}
      <div>
        {activeTab === 'tickets' && <Tickets />}
        {activeTab === 'faq' && <FAQ />}
        {activeTab === 'chat' && <Chat />}
      </div>
    </div>
  );
};
