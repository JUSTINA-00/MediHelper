/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { 
  FileText, 
  Upload, 
  User, 
  AlertCircle, 
  CheckCircle2, 
  ChevronDown, 
  ChevronUp, 
  Loader2, 
  X,
  Plus,
  Stethoscope,
  Pill,
  Activity,
  AlertTriangle
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { GoogleGenAI, Type } from "@google/genai";

// Initialize Gemini
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

interface PatientProfile {
  age: string;
  gender: string;
  diagnoses: string[];
  medications: string[];
  allergies: string[];
  surgeries: string[];
}

interface AnalysisResult {
  docType: string;
  summary: string;
  personalizedMeaning: string;
  drugInteractions: string[];
  allergyWarnings: string[];
  technicalDetails: string;
  confidenceScores: {
    summary: number;
    interactions: number;
  };
}

export default function App() {
  // State
  const [profile, setProfile] = useState<PatientProfile>({
    age: '',
    gender: '',
    diagnoses: [],
    medications: [],
    allergies: [],
    surgeries: [],
  });
  const [isProfileSaved, setIsProfileSaved] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [showTechnical, setShowTechnical] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState("Reading document...");

  // Refs for tag inputs
  const [diagInput, setDiagInput] = useState('');
  const [medInput, setMedInput] = useState('');
  const [allergyInput, setAllergyInput] = useState('');
  const [surgeryInput, setSurgeryInput] = useState('');

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const uploadedFile = e.target.files?.[0];
    if (uploadedFile) {
      setFile(uploadedFile);
      if (uploadedFile.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (e) => setFilePreview(e.target?.result as string);
        reader.readAsDataURL(uploadedFile);
      } else {
        setFilePreview(null);
      }
    }
  };

  const addTag = (field: keyof PatientProfile, value: string) => {
    if (!value.trim()) return;
    setProfile(prev => ({
      ...prev,
      [field]: [...(prev[field] as string[]), value.trim()]
    }));
  };

  const removeTag = (field: keyof PatientProfile, index: number) => {
    setProfile(prev => ({
      ...prev,
      [field]: (prev[field] as string[]).filter((_, i) => i !== index)
    }));
  };

  const analyzeDocument = async () => {
    if (!file) return;
    setIsAnalyzing(true);
    setAnalysisResult(null);
    setLoadingStatus("Reading your document...");

    try {
      // Prepare content for Gemini
      let contentPart;
      if (file.type.startsWith('image/')) {
        const base64 = await fileToBase64(file);
        contentPart = {
          inlineData: {
            mimeType: file.type,
            data: base64.split(',')[1]
          }
        };
      } else {
        const text = await file.text();
        contentPart = { text };
      }

      setLoadingStatus("Checking your medications and allergies...");
      
      const prompt = `
        You are a medical document intelligence assistant for patients. 
        Analyze the provided medical document and provide a response in JSON format.
        
        Patient Context:
        Age: ${profile.age}
        Gender: ${profile.gender}
        Diagnoses: ${profile.diagnoses.join(', ')}
        Current Medications: ${profile.medications.join(', ')}
        Allergies: ${profile.allergies.join(', ')}
        Past Surgeries: ${profile.surgeries.join(', ')}

        Requirements:
        1. Identify the document type (e.g., Prescription, Lab Report, Discharge Summary).
        2. Provide a "Plain Language Summary" that an elderly person can understand. Avoid jargon.
        3. Provide "What This Means For You" - personalized advice based on the patient's profile.
        4. Detect any drug interactions between the document and current medications.
        5. Detect any ALLERGY WARNINGS if the document mentions substances the patient is allergic to.
        6. Provide a "For Your Doctor" section with technical details.
        7. Provide confidence scores (0-100) for the summary and interaction detection.

        JSON Schema:
        {
          "docType": string,
          "summary": string,
          "personalizedMeaning": string,
          "drugInteractions": string[],
          "allergyWarnings": string[],
          "technicalDetails": string,
          "confidenceScores": {
            "summary": number,
            "interactions": number
          }
        }
      `;

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: [
          { parts: [contentPart, { text: prompt }] }
        ],
        config: {
          responseMimeType: "application/json",
        }
      });

      const result = JSON.parse(response.text || '{}');
      setAnalysisResult(result);
    } catch (error) {
      console.error("Analysis failed:", error);
      alert("Something went wrong during analysis. Please try again.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = error => reject(error);
    });
  };

  return (
    <div className="min-h-screen bg-[#FDFCFB] text-[#1A1A1A] font-sans text-[18px] selection:bg-[#0D7377]/20">
      {/* Header */}
      <header className="bg-white border-b border-gray-100 py-8 px-6 sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-[#0D7377] rounded-xl flex items-center justify-center shadow-lg shadow-[#0D7377]/20">
              <Stethoscope className="text-white w-7 h-7" />
            </div>
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-[#0D7377]">MediPlain</h1>
              <p className="text-gray-500 font-medium">Your Medical Documents, In Plain Language</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setIsProfileSaved(!isProfileSaved)}
              className="flex items-center gap-2 px-6 py-3 rounded-full border-2 border-gray-200 font-semibold hover:bg-gray-50 transition-colors"
            >
              <User className="w-5 h-5" />
              {isProfileSaved ? "Edit Profile" : "Complete Profile"}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-12">
        
        {/* Left Sidebar: Profile */}
        <div className={`lg:col-span-4 space-y-8 ${isProfileSaved ? 'hidden lg:block opacity-60 pointer-events-none' : 'block'}`}>
          <section className="bg-white rounded-[32px] p-8 shadow-xl shadow-gray-200/50 border border-gray-100">
            <div className="flex items-center gap-3 mb-8">
              <Activity className="text-[#0D7377] w-6 h-6" />
              <h2 className="text-2xl font-bold">Patient Profile</h2>
            </div>

            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-bold uppercase tracking-wider text-gray-400">Age</label>
                  <input 
                    type="number" 
                    value={profile.age}
                    onChange={(e) => setProfile({...profile, age: e.target.value})}
                    placeholder="e.g. 65"
                    className="w-full p-4 bg-gray-50 rounded-2xl border-2 border-transparent focus:border-[#0D7377] outline-none transition-all"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-bold uppercase tracking-wider text-gray-400">Gender</label>
                  <select 
                    value={profile.gender}
                    onChange={(e) => setProfile({...profile, gender: e.target.value})}
                    className="w-full p-4 bg-gray-50 rounded-2xl border-2 border-transparent focus:border-[#0D7377] outline-none transition-all appearance-none"
                  >
                    <option value="">Select</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              {/* Tag Inputs */}
              {[
                { label: 'Diagnoses', field: 'diagnoses' as const, icon: Activity, input: diagInput, setInput: setDiagInput },
                { label: 'Current Medications', field: 'medications' as const, icon: Pill, input: medInput, setInput: setMedInput },
                { label: 'Allergies', field: 'allergies' as const, icon: AlertCircle, input: allergyInput, setInput: setAllergyInput, isCritical: true },
                { label: 'Past Surgeries', field: 'surgeries' as const, icon: FileText, input: surgeryInput, setInput: setSurgeryInput },
              ].map((item) => (
                <div key={item.label} className="space-y-2">
                  <label className="text-sm font-bold uppercase tracking-wider text-gray-400 flex items-center gap-2">
                    <item.icon className="w-4 h-4" />
                    {item.label}
                  </label>
                  <div className="flex gap-2">
                    <input 
                      type="text"
                      value={item.input}
                      onChange={(e) => item.setInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && (addTag(item.field, item.input), item.setInput(''))}
                      placeholder={`Add ${item.label.toLowerCase()}...`}
                      className="flex-1 p-4 bg-gray-50 rounded-2xl border-2 border-transparent focus:border-[#0D7377] outline-none transition-all"
                    />
                    <button 
                      onClick={() => { addTag(item.field, item.input); item.setInput(''); }}
                      className="p-4 bg-gray-100 rounded-2xl hover:bg-gray-200 transition-colors"
                    >
                      <Plus className="w-6 h-6" />
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {profile[item.field].map((tag, idx) => (
                      <span 
                        key={idx} 
                        className={`px-4 py-2 rounded-full flex items-center gap-2 text-sm font-semibold ${item.isCritical ? 'bg-red-100 text-red-700' : 'bg-[#0D7377]/10 text-[#0D7377]'}`}
                      >
                        {tag}
                        <button onClick={() => removeTag(item.field, idx)}><X className="w-4 h-4" /></button>
                      </span>
                    ))}
                  </div>
                </div>
              ))}

              <button 
                onClick={() => setIsProfileSaved(true)}
                className="w-full py-5 bg-[#0D7377] text-white rounded-2xl font-bold text-xl shadow-lg shadow-[#0D7377]/30 hover:scale-[1.02] active:scale-[0.98] transition-all mt-4"
              >
                Save Profile
              </button>
            </div>
          </section>
        </div>

        {/* Main Content Area */}
        <div className="lg:col-span-8 space-y-12">
          
          {/* Upload Area */}
          {!analysisResult && !isAnalyzing && (
            <section className="bg-white rounded-[32px] p-12 shadow-xl shadow-gray-200/50 border-4 border-dashed border-gray-100 flex flex-col items-center text-center space-y-8">
              <div className="w-24 h-24 bg-gray-50 rounded-full flex items-center justify-center">
                <Upload className="w-12 h-12 text-[#0D7377]" />
              </div>
              <div className="space-y-2">
                <h2 className="text-3xl font-bold">Upload Medical Document</h2>
                <p className="text-gray-500 max-w-md mx-auto">
                  Drag and drop any prescription, scan, or photo here. We accept PDF, images, and text.
                </p>
              </div>
              
              <div className="w-full max-w-md relative">
                <input 
                  type="file" 
                  onChange={handleFileUpload}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                  accept=".pdf,.png,.jpg,.jpeg,.txt"
                />
                <div className="p-8 bg-gray-50 rounded-[24px] border-2 border-gray-200 flex items-center justify-center gap-4 group-hover:border-[#0D7377] transition-all">
                  {file ? (
                    <div className="flex items-center gap-4">
                      {filePreview ? (
                        <img src={filePreview} alt="Preview" className="w-16 h-16 object-cover rounded-lg" referrerPolicy="no-referrer" />
                      ) : (
                        <FileText className="w-12 h-12 text-[#0D7377]" />
                      )}
                      <div className="text-left">
                        <p className="font-bold truncate max-w-[200px]">{file.name}</p>
                        <p className="text-sm text-gray-500">{(file.size / 1024).toFixed(1)} KB</p>
                      </div>
                    </div>
                  ) : (
                    <span className="font-bold text-gray-400">Click or drag file here</span>
                  )}
                </div>
              </div>

              {file && (
                <button 
                  onClick={analyzeDocument}
                  className="px-12 py-5 bg-[#0D7377] text-white rounded-full font-bold text-xl shadow-lg shadow-[#0D7377]/30 hover:scale-[1.05] active:scale-[0.95] transition-all"
                >
                  Analyse Document
                </button>
              )}
            </section>
          )}

          {/* Loading State */}
          {isAnalyzing && (
            <section className="bg-white rounded-[32px] p-20 shadow-xl shadow-gray-200/50 flex flex-col items-center justify-center space-y-8">
              <motion.div 
                animate={{ scale: [1, 1.1, 1] }}
                transition={{ repeat: Infinity, duration: 2 }}
                className="w-32 h-32 bg-[#0D7377]/10 rounded-full flex items-center justify-center"
              >
                <Loader2 className="w-16 h-16 text-[#0D7377] animate-spin" />
              </motion.div>
              <div className="text-center space-y-2">
                <h3 className="text-2xl font-bold text-[#0D7377]">{loadingStatus}</h3>
                <p className="text-gray-500">This usually takes about 10 seconds...</p>
              </div>
            </section>
          )}

          {/* Results Panel */}
          {analysisResult && (
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-8"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-3xl font-bold">Analysis Results</h2>
                <button 
                  onClick={() => { setAnalysisResult(null); setFile(null); setFilePreview(null); }}
                  className="text-[#0D7377] font-bold hover:underline"
                >
                  Upload Another
                </button>
              </div>

              {/* Allergy Warning Banner */}
              {analysisResult.allergyWarnings.length > 0 && (
                <div className="bg-red-50 border-2 border-red-200 rounded-3xl p-8 flex items-start gap-6">
                  <div className="w-14 h-14 bg-red-100 rounded-2xl flex items-center justify-center shrink-0">
                    <AlertTriangle className="text-red-600 w-8 h-8" />
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-2xl font-bold text-red-800 uppercase tracking-tight">Allergy Warning Detected</h3>
                    <ul className="list-disc list-inside text-red-700 space-y-1">
                      {analysisResult.allergyWarnings.map((warning, i) => (
                        <li key={i} className="font-semibold">{warning}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {/* Doc Type Badge */}
              <div className="flex items-center gap-4">
                <span className="text-sm font-bold uppercase tracking-widest text-gray-400">Document Type</span>
                <span className="px-6 py-2 bg-gray-100 rounded-full font-bold text-[#0D7377] border border-gray-200">
                  {analysisResult.docType}
                </span>
              </div>

              {/* Plain Language Summary */}
              <section className="bg-white rounded-[32px] p-10 shadow-xl shadow-gray-200/50 border border-gray-100 space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-2xl font-bold flex items-center gap-3">
                    <FileText className="text-[#0D7377]" />
                    Plain Language Summary
                  </h3>
                  <div className="flex items-center gap-2 px-3 py-1 bg-green-50 text-green-700 rounded-lg text-sm font-bold">
                    <CheckCircle2 className="w-4 h-4" />
                    {analysisResult.confidenceScores.summary}% Confidence
                  </div>
                </div>
                <p className="text-2xl leading-relaxed text-gray-700">
                  {analysisResult.summary}
                </p>
              </section>

              {/* Personalized Meaning */}
              <section className="bg-white rounded-[32px] p-10 shadow-xl shadow-gray-200/50 border-l-[12px] border-[#0D7377] space-y-6">
                <h3 className="text-2xl font-bold flex items-center gap-3">
                  <User className="text-[#0D7377]" />
                  What This Means For You
                </h3>
                <p className="text-2xl leading-relaxed text-gray-700 italic">
                  "{analysisResult.personalizedMeaning}"
                </p>
              </section>

              {/* Drug Interactions */}
              {analysisResult.drugInteractions.length > 0 && (
                <section className="bg-amber-50 rounded-[32px] p-10 border-2 border-amber-100 space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="text-2xl font-bold text-amber-800 flex items-center gap-3">
                      <Pill className="text-amber-600" />
                      Drug Interactions Found
                    </h3>
                    <div className="flex items-center gap-2 px-3 py-1 bg-amber-100 text-amber-700 rounded-lg text-sm font-bold">
                      <AlertCircle className="w-4 h-4" />
                      {analysisResult.confidenceScores.interactions}% Confidence
                    </div>
                  </div>
                  <ul className="space-y-4">
                    {analysisResult.drugInteractions.map((interaction, i) => (
                      <li key={i} className="flex items-start gap-3 text-amber-900 font-medium">
                        <div className="w-2 h-2 rounded-full bg-amber-600 mt-3 shrink-0" />
                        {interaction}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Technical Details (Collapsible) */}
              <section className="bg-gray-50 rounded-[32px] overflow-hidden border border-gray-200">
                <button 
                  onClick={() => setShowTechnical(!showTechnical)}
                  className="w-full p-8 flex items-center justify-between hover:bg-gray-100 transition-colors"
                >
                  <span className="text-xl font-bold text-gray-500">For Your Doctor (Technical Details)</span>
                  {showTechnical ? <ChevronUp /> : <ChevronDown />}
                </button>
                <AnimatePresence>
                  {showTechnical && (
                    <motion.div 
                      initial={{ height: 0 }}
                      animate={{ height: 'auto' }}
                      exit={{ height: 0 }}
                      className="px-8 pb-8"
                    >
                      <div className="p-6 bg-white rounded-2xl border border-gray-200 font-mono text-sm text-gray-600 overflow-auto max-h-[400px]">
                        {analysisResult.technicalDetails}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>
            </motion.div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-7xl mx-auto px-6 py-12 border-t border-gray-100 text-center text-gray-400 text-sm font-medium">
        <p>© 2026 MediPlain Document Intelligence. For informational purposes only. Always consult your physician.</p>
      </footer>
    </div>
  );
}
