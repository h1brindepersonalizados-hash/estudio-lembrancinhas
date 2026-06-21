import React, { useState, useEffect, useRef } from 'react';
import { Upload, Image as ImageIcon, Sparkles, Layout, RefreshCw, Camera, AlertCircle, Download, ExternalLink, X } from 'lucide-react';

const apiKey = ""; // Cole a sua chave da API do Gemini aqui dentro das aspas!

const App = () => {
  const [originalImage, setOriginalImage] = useState(null);
  const [originalMimeType, setOriginalMimeType] = useState('image/png');
  const [processedImages, setProcessedImages] = useState([]); 
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState(null);
  const [selectedBackground, setSelectedBackground] = useState('child_park_dynamic');
  const [viewImageModal, setViewImageModal] = useState(null); 

  const fileInputRef = useRef(null);

  const backgroundOptions = [
    { 
      id: 'child_park_dynamic', 
      name: 'Crianças no Parque (Cenas Dinâmicas)', 
      prompts: [
        'Analyze the personalized product theme. Create a highly realistic, heartwarming scene of a child in a beautiful sunny green park, naturally holding or interacting with this product. The child clothing and activities should match the product theme perfectly. Soft natural lighting, professional lifestyle product photography with elegant bokeh. Gift centered and well-composed.',
        'Analyze the personalized product theme. Create a DIFFERENT, highly realistic scene of a different child in another part of a sunny park, interacting naturally with the product. The environment, child gender/age, and styling must dynamically match the product theme. Different natural soft lighting, different perspective. Gift centered and well-composed.'
      ]
    },
    { 
      id: 'studio', 
      name: 'Estúdio Clean (2 Variações)', 
      prompts: [
        'clean minimalist product photo studio background with soft, professional lighting, neutral gray gradient. The object is centered and well-composed.',
        'clean minimalist photo studio background with a different soft neutral gradient and slightly different lighting angle, still centered and well-composed.'
      ]
    },
    { 
      id: 'neutral', 
      name: 'Fundo Neutro (2 Tons)', 
      prompts: [
        'solid, clean, neutral beige background with even, soft product lighting. The object is centered for a professional catalog look.',
        'solid, clean, DIFFERENT neutral color (e.g., light gray, off-white) background with different soft product lighting. Object centered, different catalog look.'
      ]
    },
    { 
      id: 'nature', 
      name: 'Cena Natural (2 Cenários)', 
      prompts: [
        'soft, blurred natural outdoor setting with gentle sunlight, possibly on a mossy stone or wooden surface. The object is the clear focal point, beautifully framed by the natural elements.',
        'different, soft blurred natural outdoor setting (e.g., rustic wooden table, different part of a stone patio) with different gentle sunlight. Different natural frame, different perspective.'
      ]
    },
  ];

  const fetchWithRetry = async (url, options, retries = 5, backoff = 1000) => {
    try {
      const response = await fetch(url, options);
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Erro API (${response.status}): ${errorText}`);
      }
      return await response.json();
    } catch (err) {
      if (retries > 0) {
        await new Promise(resolve => setTimeout(resolve, backoff));
        return fetchWithRetry(url, options, retries - 1, backoff * 2);
      }
      throw err;
    }
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      setOriginalMimeType(file.type);
      const reader = new FileReader();
      reader.onloadend = () => {
        setOriginalImage(reader.result);
        setProcessedImages([]); 
        setError(null);
      };
      reader.onerror = () => setError("Erro ao ler o ficheiro.");
      reader.readAsDataURL(file);
    }
  };

  const enhanceAndChangeBackground = async () => {
    if (!originalImage) return;
    
    setLoading(true);
    setStatus('A analisar o tema e a gerar 2 cenas...');
    setError(null);
    setProcessedImages([]); 

    const selectedBg = backgroundOptions.find(bg => bg.id === selectedBackground);
    
    try {
      const base64Data = originalImage.split(',')[1];
      const model = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image-preview:generateContent?key=${apiKey}`;
      const headers = { 'Content-Type': 'application/json' };
      
      const [result1, result2] = await Promise.all([
        fetchWithRetry(model, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            contents: [{
              parts: [
                { text: `Isolate the main object (personalized gift/favor) from the original image. Improve its details, sharpness, and colors to a professional catalog standard. Place it in this scene: ${selectedBg.prompts[0]}. Re-center the object and ensure it is perfectly framed for a professional look. High resolution, professional product photography.` },
                { inlineData: { mimeType: originalMimeType, data: base64Data } }
              ]
            }],
            generationConfig: { responseModalities: ['TEXT', 'IMAGE'] }
          })
        }),
        fetchWithRetry(model, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            contents: [{
              parts: [
                { text: `Isolate the main object (personalized gift/favor) from the original image. Improve its details, sharpness, and colors to a professional catalog standard. Place it in this scene: ${selectedBg.prompts[1]}. Re-center the object and ensure it is perfectly framed for a professional look. High resolution, professional product photography.` },
                { inlineData: { mimeType: originalMimeType, data: base64Data } }
              ]
            }],
            generationConfig: { responseModalities: ['TEXT', 'IMAGE'] }
          })
        })
      ]);

      const imagePart1 = result1.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
      const image1Base64 = imagePart1?.inlineData?.data;

      const imagePart2 = result2.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
      const image2Base64 = imagePart2?.inlineData?.data;

      if (image1Base64 && image2Base64) {
        setProcessedImages([
          `data:${imagePart1.inlineData.mimeType || 'image/png'};base64,${image1Base64}`,
          `data:${imagePart2.inlineData.mimeType || 'image/png'};base64,${image2Base64}`
        ]);
      } else {
        throw new Error("A IA não conseguiu gerar ambas as imagens. Tente novamente.");
      }
    } catch (err) {
      console.error("Erro no processamento:", err);
      setError(err.message || "Ocorreu um erro ao processar a imagem.");
    } finally {
      setLoading(false);
      setStatus('');
    }
  };

  const downloadDirectly = (imageDataUrl, format, index) => {
    try {
      const link = document.createElement('a');
      link.href = imageDataUrl;
      link.download = `lembrancinha_profissional_${index + 1}.${format}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error("Download direto falhou, abrindo visualização manual.", err);
      setViewImageModal({ url: imageDataUrl, index });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2 text-slate-800">
              <Sparkles className="text-purple-600" /> Estúdio de Lembrancinhas IA
            </h1>
            <p className="text-slate-500 mt-2">Fotos profissionais inteligentes com deteção automática de temas.</p>
          </div>
          
          <button 
            onClick={() => fileInputRef.current?.click()}
            className="bg-purple-600 hover:bg-purple-700 text-white px-6 py-3 rounded-xl font-semibold flex items-center justify-center gap-2 transition-all shadow-lg"
          >
            <Upload size={20} /> Carregar Foto
          </button>
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleImageUpload} 
            className="hidden" 
            accept="image/*" 
          />
        </header>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-600 p-4 rounded-xl mb-6 flex items-start gap-3">
            <AlertCircle className="flex-shrink-0 mt-0.5" size={18} />
            <div className="text-sm">
              <p className="font-bold">Aviso</p>
              <p>{error}</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-6">
            {!originalImage ? (
              <div 
                onClick={() => fileInputRef.current?.click()}
                className="aspect-video border-2 border-dashed border-slate-300 rounded-3xl flex flex-col items-center justify-center bg-white cursor-pointer hover:border-purple-400 transition-colors"
              >
                <ImageIcon className="text-slate-300 mb-4" size={48} />
                <p className="text-slate-500 font-medium">Clique para enviar a foto da lembrancinha</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <div className="space-y-2 text-center col-span-1">
                  <span className="text-xs font-bold uppercase text-slate-400">Original</span>
                  <div className="relative rounded-2xl overflow-hidden border border-slate-200 shadow-sm aspect-square bg-slate-100">
                    <img src={originalImage} alt="Original" className="w-full h-full object-contain p-2" />
                  </div>
                </div>

                {loading ? (
                  <div className="space-y-2 text-center col-span-1 md:col-span-2 flex flex-col items-center justify-center aspect-square md:aspect-auto">
                    <RefreshCw className="animate-spin text-purple-600 mb-4" size={48} />
                    <p className="text-sm font-medium animate-pulse">{status}</p>
                  </div>
                ) : processedImages.length > 0 ? (
                  processedImages.map((image, index) => (
                    <div key={index} className="space-y-2 text-center col-span-1">
                      <span className="text-xs font-bold uppercase text-purple-400">Cena {index + 1} (IA)</span>
                      <div className="relative rounded-2xl overflow-hidden border border-slate-200 shadow-xl aspect-square bg-white flex flex-col items-center justify-center">
                        <div className="w-full h-full flex flex-col justify-between p-2">
                          <div className="flex-grow flex items-center justify-center overflow-hidden cursor-pointer" onClick={() => setViewImageModal({ url: image, index })}>
                            <img src={image} alt={`Cena ${index + 1}`} className="max-w-full max-h-[75%] object-contain hover:scale-105 transition-transform duration-300" />
                          </div>
                          
                          <div className="space-y-1 mt-2 border-t pt-2 border-slate-100">
                            <div className="flex gap-1 justify-center">
                              <button
                                onClick={() => downloadDirectly(image, 'png', index)}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold py-1 px-2 rounded flex items-center gap-1 transition-all"
                              >
                                <Download size={10} /> PNG
                              </button>
                              <button
                                onClick={() => downloadDirectly(image, 'jpeg', index)}
                                className="bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold py-1 px-2 rounded flex items-center gap-1 transition-all"
                              >
                                <Download size={10} /> JPEG
                              </button>
                            </div>
                            <button
                              onClick={() => setViewImageModal({ url: image, index })}
                              className="w-full text-slate-500 hover:text-slate-800 text-[10px] py-1 font-medium flex items-center justify-center gap-1 border border-slate-100 rounded hover:bg-slate-50"
                            >
                              <ExternalLink size={10} /> Visualizar / Guardar Manualmente
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="space-y-2 text-center col-span-1 md:col-span-2 lg:col-span-2 flex flex-col items-center justify-center aspect-square md:aspect-auto">
                    <Camera size={64} className="opacity-10 mb-4" />
                    <p className="text-sm text-slate-400">Gere as imagens para ver os resultados</p>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-4 space-y-6">
            {originalImage && (
              <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200">
                <h3 className="text-lg font-bold flex items-center gap-2 mb-6">
                  <Layout className="text-purple-500" size={20} /> Estilos de Fundo
                </h3>
                <div className="space-y-3 mb-8">
                  {backgroundOptions.map((bg) => (
                    <button
                      key={bg.id}
                      onClick={() => setSelectedBackground(bg.id)}
                      className={`w-full p-4 text-left rounded-xl border transition-all ${
                        selectedBackground === bg.id 
                        ? 'border-purple-600 bg-purple-50 text-purple-800 ring-2 ring-purple-100' 
                        : 'border-slate-100 bg-slate-50 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <p className="font-bold text-sm">{bg.name}</p>
                    </button>
                  ))}
                </div>
                
                <button
                  onClick={enhanceAndChangeBackground}
                  disabled={loading}
                  className="w-full bg-slate-900 hover:bg-slate-800 text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2 disabled:opacity-50 transition-all shadow-lg"
                >
                  {loading ? <RefreshCw className="animate-spin" /> : <Sparkles size={20} />}
                  {loading ? 'A processar 2 fotos...' : 'Melhorar e Gerar 2 Fotos'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {viewImageModal && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full relative shadow-2xl flex flex-col items-center">
            <button 
              onClick={() => setViewImageModal(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-800"
            >
              <X size={24} />
            </button>
            <h4 className="text-lg font-bold text-slate-800 mb-2">Guardar Imagem {viewImageModal.index + 1}</h4>
            <p className="text-xs text-slate-500 text-center mb-4">
              Mantenha o dedo pressionado em cima da imagem e selecione <strong>"Guardar imagem"</strong> ou <strong>"Fazer o download da imagem"</strong>.
            </p>
            <div className="border border-slate-200 rounded-2xl overflow-hidden max-h-[60vh] flex items-center justify-center bg-slate-100 p-2 mb-4 w-full">
              <img src={viewImageModal.url} alt="Resultado" className="max-h-full max-w-full object-contain" />
            </div>
            <button onClick={() => setViewImageModal(null)} className="bg-slate-900 text-white text-sm font-semibold px-6 py-2 rounded-xl">
              Concluído
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
