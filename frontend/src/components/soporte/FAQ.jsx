import { useState, useEffect } from 'react';
import { supportService } from '../../services/supportService';
import { Search, ChevronDown, ChevronUp, BookOpen } from 'lucide-react';

export const FAQ = () => {
  const [faqs, setFaqs] = useState([]);
  const [filteredFaqs, setFilteredFaqs] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [expandedId, setExpandedId] = useState(null);
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    loadFAQs();
  }, []);

  useEffect(() => {
    filterFAQs();
  }, [searchTerm, selectedCategory, faqs]);

  const loadFAQs = async () => {
    const data = await supportService.getFAQs();
    setFaqs(data);
    setFilteredFaqs(data);

    const cats = supportService.getFAQCategories();
    setCategories(cats);
  };

  const filterFAQs = () => {
    let filtered = faqs;

    // Filtrar por categoría
    if (selectedCategory !== 'all') {
      filtered = filtered.filter((faq) => faq.categoria === selectedCategory);
    }

    // Filtrar por búsqueda
    if (searchTerm) {
      filtered = filtered.filter(
        (faq) =>
          faq.pregunta.toLowerCase().includes(searchTerm.toLowerCase()) ||
          faq.respuesta.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    setFilteredFaqs(filtered);
  };

  const toggleExpand = (id) => {
    setExpandedId(expandedId === id ? null : id);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="card bg-gradient-to-r from-primary-50 to-primary-100">
        <div className="flex items-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-600">
            <BookOpen className="h-6 w-6 text-white" />
          </div>
          <div className="ml-4">
            <h2 className="text-xl font-semibold text-gray-900">
              Preguntas Frecuentes
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              Encuentra respuestas rápidas a las preguntas más comunes
            </p>
          </div>
        </div>
      </div>

      {/* Buscador y filtros */}
      <div className="grid gap-4 md:grid-cols-2">
        {/* Búsqueda */}
        <div className="relative">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
            <Search className="h-5 w-5 text-gray-400" />
          </div>
          <input
            type="text"
            placeholder="Buscar en preguntas frecuentes..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="input-field pl-10"
          />
        </div>

        {/* Filtro por categoría */}
        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="input-field"
        >
          <option value="all">Todas las categorías</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {/* Lista de FAQs */}
      <div className="space-y-3">
        {filteredFaqs.length === 0 ? (
          <div className="card text-center py-12">
            <Search className="mx-auto h-12 w-12 text-gray-300" />
            <p className="mt-4 text-gray-500">
              No se encontraron preguntas frecuentes
            </p>
          </div>
        ) : (
          filteredFaqs.map((faq) => (
            <div
              key={faq.id}
              className="card cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => toggleExpand(faq.id)}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center">
                    <span className="rounded-full bg-primary-100 px-3 py-1 text-xs font-medium text-primary-700">
                      {faq.categoria}
                    </span>
                  </div>
                  <h3 className="mt-3 text-lg font-medium text-gray-900">
                    {faq.pregunta}
                  </h3>

                  {expandedId === faq.id && (
                    <div className="mt-4 border-t border-gray-200 pt-4">
                      <p className="text-gray-700 whitespace-pre-line">
                        {faq.respuesta}
                      </p>
                    </div>
                  )}
                </div>
                <div className="ml-4">
                  {expandedId === faq.id ? (
                    <ChevronUp className="h-5 w-5 text-gray-400" />
                  ) : (
                    <ChevronDown className="h-5 w-5 text-gray-400" />
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Ayuda adicional */}
      <div className="card bg-gray-50">
        <div className="flex items-start">
          <div className="flex-shrink-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-100">
              <BookOpen className="h-5 w-5 text-primary-600" />
            </div>
          </div>
          <div className="ml-4 flex-1">
            <h3 className="text-sm font-medium text-gray-900">
              ¿No encontraste lo que buscabas?
            </h3>
            <p className="mt-1 text-sm text-gray-600">
              Puedes crear un ticket de soporte o contactarnos directamente por chat.
            </p>
            <div className="mt-3 flex space-x-3">
              <button className="btn-primary text-sm">
                Crear Ticket
              </button>
              <button className="btn-secondary text-sm">
                Iniciar Chat
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
