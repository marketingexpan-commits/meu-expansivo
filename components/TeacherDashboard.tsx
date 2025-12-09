// src/components/TeacherDashboard.tsx
import React, { useState, useCallback, useEffect } from 'react'; 
import { Teacher, Student, GradeEntry, BimesterData, SchoolUnit } from '../types';
import { 
  calculateBimesterMedia, 
  calculateFinalData, 
  SCHOOL_GRADES_LIST, 
  SCHOOL_SHIFTS_LIST  
} from '../constants'; 
import { Button } from './Button';
import { SchoolLogo } from './SchoolLogo';

interface TeacherDashboardProps {
  teacher: Teacher;
  currentUnit?: SchoolUnit; 
  students: Student[];
  grades: GradeEntry[];
  onSaveGrade: (grade: GradeEntry) => Promise<void>; // ALTERADO: Salva apenas uma nota (Async)
  onLogout: () => void;
}

export const TeacherDashboard: React.FC<TeacherDashboardProps> = ({ teacher, students, grades, onSaveGrade, onLogout }) => {
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  
  const [selectedStage, setSelectedStage] = useState<string>('bimester1');
  const [isSaving, setIsSaving] = useState(false); // Estado de carregamento

  // Usa a unidade do objeto professor logado
  const activeUnit = teacher.unit;

  const [filterGrade, setFilterGrade] = useState<string>('');
  const [filterShift, setFilterShift] = useState<string>('');

  const [nota, setNota] = useState<number | ''>('');
  const [recuperacao, setRecuperacao] = useState<number | ''>('');
  const [faltas, setFaltas] = useState<number | ''>('');
  const [topic, setTopic] = useState('');
  
  const [notaRecFinal, setNotaRecFinal] = useState<number | ''>('');

  const [currentGradeData, setCurrentGradeData] = useState<GradeEntry | null>(null);

  const teacherSubjects = teacher.subjects;

  // Filtra alunos APENAS da unidade logada + Filtros Opcionais
  const filteredStudents = students.filter(student => {
    const matchesUnit = student.unit === activeUnit;
    const matchesGrade = filterGrade ? student.gradeLevel === filterGrade : true;
    const matchesShift = filterShift ? student.shift === filterShift : true;
    return matchesUnit && matchesGrade && matchesShift;
  });

  const getStageDisplay = (stage: string) => {
      if (stage === 'recuperacaoFinal') return 'Recuperação Final';
      
      const isRecovery = stage.includes('_rec');
      const bimesterKey = stage.replace('_rec', '');
      const number = bimesterKey.replace('bimester', '');
      
      return isRecovery ? `Recuperação ${number}º Bimestre` : `${number}º Bimestre`;
  }
  
  const reloadInputState = useCallback((
      student: Student | null, 
      subject: string, 
      stage: string, 
      currentGrades: GradeEntry[]
  ) => {
    if (student && subject) {
        const gradeEntry = currentGrades.find(g => g.studentId === student.id && g.subject === subject);
        setCurrentGradeData(gradeEntry || null);

        if (gradeEntry) {
            setTopic(gradeEntry.difficultyTopic || '');
            
            if (stage === 'recuperacaoFinal') {
                setNotaRecFinal(gradeEntry.recuperacaoFinal ?? '');
                setNota(''); setRecuperacao(''); setFaltas('');
            } else {
                const bimesterKey = stage.replace('_rec', '') as keyof GradeEntry['bimesters'];
                const bimesterData = gradeEntry.bimesters[bimesterKey];
                
                setNota(bimesterData.nota ?? '');
                setRecuperacao(bimesterData.recuperacao ?? '');
                setFaltas(bimesterData.faltas);
            }
        } else {
            setNota(''); setRecuperacao(''); setFaltas(''); setTopic(''); setNotaRecFinal('');
        }
    } else {
        setCurrentGradeData(null);
    }
  }, []);

  const handleStudentSelect = (student: Student) => {
    setSelectedStudent(student);
    if (!selectedSubject && teacherSubjects.length > 0) {
        setSelectedSubject(teacherSubjects[0]);
    }
  };
  
  useEffect(() => {
    reloadInputState(selectedStudent, selectedSubject, selectedStage, grades);
  }, [selectedStage, selectedSubject, selectedStudent, grades, reloadInputState]);

  const handleInputChange = (setter: React.Dispatch<React.SetStateAction<number | ''>>) => (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value;
      setter(val === '' ? '' : parseFloat(val));
  };
  
  const handleGradeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent || !selectedSubject) {
        alert("Selecione um aluno e uma disciplina.");
        return;
    }

    setIsSaving(true); // Inicia loading

    const existingGrade = grades.find(g => g.studentId === selectedStudent.id && g.subject === selectedSubject);
    
    // Base bimesters
    const baseBimesters = existingGrade?.bimesters || {
        bimester1: { nota: null, recuperacao: null, media: 0, faltas: 0 },
        bimester2: { nota: null, recuperacao: null, media: 0, faltas: 0 },
        bimester3: { nota: null, recuperacao: null, media: 0, faltas: 0 },
        bimester4: { nota: null, recuperacao: null, media: 0, faltas: 0 },
    };

    let newBimesters = { ...baseBimesters };
    let newRecFinal = existingGrade?.recuperacaoFinal ?? null;

    if (selectedStage === 'recuperacaoFinal') {
        newRecFinal = notaRecFinal !== '' ? Number(notaRecFinal) : null;
    } else {
        const bimesterKey = selectedStage.replace('_rec', '') as keyof GradeEntry['bimesters'];
        const isRecoveryView = selectedStage.includes('_rec');
        const currentData = newBimesters[bimesterKey];
        
        const notaToSave = isRecoveryView ? currentData.nota : (nota !== '' ? Number(nota) : null);
        const recToSave = !isRecoveryView ? currentData.recuperacao : (recuperacao !== '' ? Number(recuperacao) : null);
        const faltasToSave = isRecoveryView ? currentData.faltas : (faltas !== '' ? Number(faltas) : 0);

        const rawBimesterData: BimesterData = {
            nota: notaToSave,
            recuperacao: recToSave,
            faltas: faltasToSave,
            media: 0, 
        };
        
        newBimesters[bimesterKey] = calculateBimesterMedia(rawBimesterData);
    }
    
    const finalData = calculateFinalData(newBimesters, newRecFinal); 
    
    const gradeToSave: GradeEntry = {
        id: existingGrade ? existingGrade.id : `grade-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        studentId: selectedStudent.id,
        subject: selectedSubject,
        bimesters: newBimesters,
        recuperacaoFinal: newRecFinal,
        ...finalData,
        difficultyTopic: topic,
        lastUpdated: new Date().toISOString(),
    };
    
    // ENVIA PARA O FIREBASE (APP.TSX TRATA)
    await onSaveGrade(gradeToSave);

    setIsSaving(false);
    alert(`Dados de ${getStageDisplay(selectedStage)} salvos com sucesso!`);
    // O reloadInputState acontecerá automaticamente via useEffect quando 'grades' atualizar pelo Firestore
  };

  const getBimesterDataDisplay = () => {
      if (!currentGradeData || selectedStage === 'recuperacaoFinal') return null;
      const key = selectedStage.replace('_rec', '') as keyof GradeEntry['bimesters'];
      return currentGradeData.bimesters[key];
  }

  const getAnnualMediaValue = () => {
      if (!currentGradeData) return 0;
      const b1 = currentGradeData.bimesters.bimester1.media || 0;
      const b2 = currentGradeData.bimesters.bimester2.media || 0;
      const b3 = currentGradeData.bimesters.bimester3.media || 0;
      const b4 = currentGradeData.bimesters.bimester4.media || 0;
      return (b1 + b2 + b3 + b4) / 4;
  };

  const getAnnualMediaDisplay = () => {
      if (!currentGradeData) return '-';
      return getAnnualMediaValue().toFixed(1);
  };

  const formatTableGrade = (val: number) => val > 0 ? val.toFixed(1) : '-';

  const isRecoveryMode = selectedStage.includes('_rec') && selectedStage !== 'recuperacaoFinal';
  const isAnnualMediaPassing = getAnnualMediaValue() >= 7;

  return (
    <div className="p-6 bg-gray-100 min-h-screen">
      <div className="max-w-7xl mx-auto bg-white shadow-lg rounded-lg p-6">
        <div className="flex justify-between items-center mb-6 border-b pb-4">
          <div className="flex items-center gap-3">
             <SchoolLogo variant="header" />
             <div>
                <h1 className="text-xl font-bold text-gray-800">
                   Painel do Professor(a) {teacher.name.split(' ')[0]}
                </h1>
                {/* Exibe a unidade logada */}
                <p className="text-sm text-gray-500 font-medium mt-1">
                   Unidade: <span className="text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">{activeUnit}</span>
                </p>
             </div>
          </div>
          <Button variant="secondary" onClick={onLogout}>Sair</Button>
        </div>

        <div className="flex flex-col md:flex-row space-y-6 md:space-y-0 md:space-x-6">
          <div className="w-full md:w-1/3 p-4 border rounded-lg shadow-md h-full bg-white flex flex-col">
            <h2 className="text-xl font-semibold mb-4 text-gray-800 border-b pb-2">Alunos da Turma</h2>
            
            {/* --- ÁREA DE FILTROS --- */}
            <div className="mb-4 space-y-3 bg-gray-50 p-3 rounded-lg border border-gray-200">
                <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider">Filtrar por:</h3>
                
                {/* UNIDADE FIXA NA UNIDADE LOGADA */}
                <div>
                   <label className="text-xs text-gray-400 block mb-1">Unidade Escolar</label>
                   <div className="w-full text-sm p-2 border border-gray-300 rounded bg-gray-100 text-gray-600 font-medium cursor-not-allowed">
                       {activeUnit}
                   </div>
                </div>

                <select 
                    value={filterGrade} 
                    onChange={e => setFilterGrade(e.target.value)}
                    className="w-full text-sm p-2 border border-gray-300 rounded focus:ring-blue-500 focus:border-blue-500"
                >
                    <option value="">Todas as Séries</option>
                    {/* ADICIONADO: MAPEAMENTO DE TODAS AS SÉRIES */}
                    {SCHOOL_GRADES_LIST.map((grade) => (
                      <option key={grade} value={grade}>{grade}</option>
                    ))}
                </select>

                <select 
                    value={filterShift} 
                    onChange={e => setFilterShift(e.target.value)}
                    className="w-full text-sm p-2 border border-gray-300 rounded focus:ring-blue-500 focus:border-blue-500"
                >
                    <option value="">Todos os Turnos</option>
                    {/* ADICIONADO: MAPEAMENTO DE TODOS OS TURNOS */}
                    {SCHOOL_SHIFTS_LIST.map((shift) => (
                      <option key={shift} value={shift}>{shift}</option>
                    ))}
                </select>
            </div>

            <div className="flex-1 overflow-y-auto pr-2">
              <ul className="divide-y divide-gray-200">
                {filteredStudents.length > 0 ? (
                    filteredStudents.map(student => (
                    <li
                        key={student.id}
                        className={`p-3 cursor-pointer hover:bg-blue-50 transition rounded-md mb-1 ${selectedStudent?.id === student.id ? 'bg-blue-100 border-l-4 border-blue-500 shadow-sm' : ''}`}
                        onClick={() => handleStudentSelect(student)}
                    >
                        <span className="font-bold text-gray-900 block">{student.name}</span>
                        <span className="text-xs text-gray-500 block mt-1">Matrícula: {student.code}</span>
                        {/* Exibição da Série */}
                        <span className="text-xs text-gray-400 block mt-0.5">{student.gradeLevel}</span>
                        <div className="flex justify-between items-center mt-1">
                            <span className="text-[10px] text-white bg-blue-600 px-1.5 py-0.5 rounded">{student.unit}</span>
                            <span className="text-[10px] text-gray-500">{student.schoolClass} - {student.shift}</span>
                        </div>
                    </li>
                    ))
                ) : (
                    <li className="p-4 text-center text-sm text-gray-500 italic">
                        Nenhum aluno encontrado nesta unidade com os filtros selecionados.
                    </li>
                )}
              </ul>
            </div>
          </div>
            
          <div className="w-full md:w-2/3 p-6 border rounded-lg shadow-md bg-blue-50 overflow-y-auto max-h-[85vh]">
            <h2 className="text-xl font-bold mb-6 text-blue-900 flex items-center">
                <span className="bg-blue-200 text-blue-800 rounded-full w-8 h-8 flex items-center justify-center mr-3 text-sm">📝</span>
                Lançamento de Notas
            </h2>
            
            {!selectedStudent ? (
                <div className="flex flex-col items-center justify-center h-64 text-gray-400">
                    <p className="text-lg">Selecione um aluno na lista ao lado.</p>
                </div>
            ) : (
                <form onSubmit={handleGradeSubmit} className="bg-white p-6 rounded-lg shadow-sm mb-8">
                    
                    {/* SELEÇÃO DE UNIDADE BLOQUEADA NO FORMULÁRIO */}
                    <div className="bg-blue-50 p-4 rounded-lg border border-blue-100 mb-6">
                      <label className="block text-sm font-bold text-blue-900 mb-1">Unidade Escolar</label>
                      <div className="w-full border-blue-300 rounded-lg shadow-sm p-2.5 border text-blue-900 font-medium bg-blue-100 cursor-not-allowed">
                        {activeUnit}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                        <div>
                            <label className="block text-sm font-bold text-gray-700 mb-1">Disciplina</label>
                            <select value={selectedSubject} onChange={(e) => setSelectedSubject(e.target.value)} className="w-full p-2.5 border border-gray-300 rounded-md bg-gray-50" required>
                                <option value="">Selecione...</option>
                                {teacherSubjects.map(subject => (<option key={subject} value={subject}>{subject}</option>))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-bold text-gray-700 mb-1">Bimestre / Etapa</label>
                            <select value={selectedStage} onChange={(e) => setSelectedStage(e.target.value)} className="w-full p-2.5 border border-blue-300 rounded-md bg-blue-50 font-medium text-blue-900" required>
                                <option value="bimester1">1º Bimestre</option>
                                <option value="bimester1_rec">Recuperação 1º Bimestre</option>
                                <option value="bimester2">2º Bimestre</option>
                                <option value="bimester2_rec">Recuperação 2º Bimestre</option>
                                <option value="bimester3">3º Bimestre</option>
                                <option value="bimester3_rec">Recuperação 3º Bimestre</option>
                                <option value="bimester4">4º Bimestre</option>
                                <option value="bimester4_rec">Recuperação 4º Bimestre</option>
                                <option value="recuperacaoFinal">Recuperação Final</option>
                            </select>
                        </div>
                    </div>

                    {selectedSubject && (
                        <div className="space-y-6 animate-fade-in-up">
                            
                            {/* Card de Destaque - BIMESTRE */}
                            {selectedStage !== 'recuperacaoFinal' && (
                                <div className="bg-blue-50 p-4 rounded-lg border border-blue-100 mb-6">
                                    <div className="flex justify-between items-center mb-3 pb-2 border-b border-blue-200">
                                        <h3 className="font-bold text-lg text-blue-900">{getStageDisplay(selectedStage).replace('Recuperação ', '')}</h3>
                                        <span className={`px-2 py-1 rounded text-xs font-bold uppercase ${ isAnnualMediaPassing ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800' }`}>
                                            {currentGradeData ? (isAnnualMediaPassing ? 'NA MÉDIA' : 'ABAIXO DA MÉDIA') : 'SEM REGISTRO'}
                                        </span>
                                    </div>
                                    <div className="grid grid-cols-3 gap-4 text-center divide-x divide-blue-200">
                                        <div>
                                            <span className="block text-xs text-blue-600 font-semibold uppercase tracking-wider mb-1">Nota Lançada</span>
                                            <span className="block text-xl font-bold text-gray-700">{getBimesterDataDisplay()?.nota ?? '-'}</span>
                                        </div>
                                        <div>
                                            <span className="block text-xs text-blue-600 font-semibold uppercase tracking-wider mb-1">Recuperação</span>
                                            <span className="block text-xl font-bold text-gray-700">{getBimesterDataDisplay()?.recuperacao ?? '-'}</span>
                                        </div>
                                        <div>
                                            <span className="block text-xs text-blue-600 font-semibold uppercase tracking-wider mb-1">Média Anual</span>
                                            <span className="block text-2xl font-extrabold text-blue-800">{getAnnualMediaDisplay()}</span>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Campos para BIMESTRE ou RECUPERAÇÃO DE BIMESTRE */}
                            {selectedStage !== 'recuperacaoFinal' && (
                                <div className="grid grid-cols-3 gap-4">
                                    <div className={isRecoveryMode ? "opacity-60" : ""}>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Nota (0-10) {isRecoveryMode && <span className="text-xs text-gray-500">(Leitura)</span>}
                                        </label>
                                        <input type="number" step="0.1" min="0" max="10" value={nota} onChange={handleInputChange(setNota)} disabled={isRecoveryMode} className={`w-full p-2 border border-gray-300 rounded text-center font-bold text-lg ${isRecoveryMode ? 'bg-gray-100 cursor-not-allowed' : 'bg-white'}`} placeholder="-" />
                                    </div>
                                    <div className={!isRecoveryMode ? "opacity-60" : ""}>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Recuperação { !isRecoveryMode && <span className="text-xs text-gray-500">(Leitura)</span>}
                                        </label>
                                        <input type="number" step="0.1" min="0" max="10" value={recuperacao} onChange={handleInputChange(setRecuperacao)} disabled={!isRecoveryMode} className={`w-full p-2 border border-gray-300 rounded text-center text-gray-600 ${!isRecoveryMode ? 'bg-gray-100 cursor-not-allowed' : 'bg-white font-bold'}`} placeholder="-" />
                                    </div>
                                    <div className={isRecoveryMode ? "opacity-60" : ""}>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">Faltas</label>
                                        <input type="number" min="0" value={faltas} onChange={handleInputChange(setFaltas)} disabled={isRecoveryMode} className={`w-full p-2 border border-gray-300 rounded text-center ${isRecoveryMode ? 'bg-gray-100 cursor-not-allowed' : 'bg-white'}`} placeholder="0" />
                                    </div>
                                </div>
                            )}

                            {/* Campos para RECUPERAÇÃO FINAL */}
                            {selectedStage === 'recuperacaoFinal' && (
                                <div className="bg-red-50 p-6 rounded-lg border border-red-200">
                                    <h3 className="font-bold text-red-900 mb-4 border-b border-red-200 pb-2">Lançamento de Recuperação Final</h3>
                                    <div className="flex items-center justify-between mb-4">
                                        <div className="text-center">
                                            <span className="block text-xs uppercase text-gray-500 font-bold">Média Anual Atual</span>
                                            <span className="text-2xl font-bold text-gray-800">{currentGradeData?.mediaAnual ?? '-'}</span>
                                        </div>
                                        <div className="text-4xl text-gray-300">→</div>
                                        <div className="w-1/2">
                                            <label className="block text-sm font-bold text-red-800 mb-1">Nota da Prova Final</label>
                                            <input type="number" step="0.1" min="0" max="10" value={notaRecFinal} onChange={handleInputChange(setNotaRecFinal)} className="w-full p-3 border-2 border-red-300 rounded-md focus:border-red-600 text-center font-bold text-xl text-red-900" placeholder="0.0" />
                                        </div>
                                    </div>
                                    <p className="text-xs text-red-600 italic">
                                        * A Média Final será: (Média Anual + Nota Prova Final) / 2. Necessário 5.0 para aprovação.
                                    </p>
                                </div>
                            )}
                        
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Observação Geral / Dificuldade <span className="text-xs text-gray-400 ml-2">(Opcional)</span></label>
                                <textarea value={topic} onChange={(e) => setTopic(e.target.value)} className="w-full p-3 border border-gray-300 rounded-md" rows={2} placeholder="Registre aqui dificuldades específicas..." />
                            </div>

                            {/* BOTÃO DE SALVAR */}
                            <div className="flex">
                                <Button 
                                    type="submit" 
                                    disabled={isSaving}
                                    className={`w-full py-3 shadow-md flex justify-center items-center ${isSaving ? 'opacity-70 cursor-not-allowed' : ''}`}
                                >
                                    {isSaving ? 'Salvando...' : 'Salvar Lançamento'}
                                </Button>
                            </div>
                        </div>
                    )}
                </form>
            )}
            
            {/* Tabela Resumo */}
            {selectedStudent && (
             <div className="mt-8">
                <h3 className="text-lg font-bold text-gray-700 mb-4 flex items-center"><span className="mr-2">📊</span> Boletim Geral do Aluno</h3>
                <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Disciplina</th>
                                <th className="px-2 py-3 text-center text-xs font-medium text-gray-500 uppercase">1º Bim</th>
                                <th className="px-2 py-3 text-center text-xs font-medium text-gray-500 uppercase">2º Bim</th>
                                <th className="px-2 py-3 text-center text-xs font-medium text-gray-500 uppercase">3º Bim</th>
                                <th className="px-2 py-3 text-center text-xs font-medium text-gray-500 uppercase">4º Bim</th>
                                <th className="px-2 py-3 text-center text-xs font-bold text-red-500 uppercase">Rec. Final</th>
                                <th className="px-2 py-3 text-center text-xs font-bold text-blue-700 uppercase">Média Final</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {grades.filter(g => g.studentId === selectedStudent.id).map((g) => (
                                <tr key={g.id} className="hover:bg-gray-50 transition">
                                    <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900">{g.subject}</td>
                                    <td className="px-2 py-3 text-center text-sm text-gray-500">{formatTableGrade(g.bimesters.bimester1.media)}</td>
                                    <td className="px-2 py-3 text-center text-sm text-gray-500">{formatTableGrade(g.bimesters.bimester2.media)}</td>
                                    <td className="px-2 py-3 text-center text-sm text-gray-500">{formatTableGrade(g.bimesters.bimester3.media)}</td>
                                    <td className="px-2 py-3 text-center text-sm text-gray-500">{formatTableGrade(g.bimesters.bimester4.media)}</td>
                                    <td className="px-2 py-3 text-center text-sm font-bold text-red-600">{g.recuperacaoFinal ? g.recuperacaoFinal.toFixed(1) : '-'}</td>
                                    <td className="px-2 py-3 text-center text-sm font-bold text-blue-900">{g.mediaFinal.toFixed(1)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
             </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};