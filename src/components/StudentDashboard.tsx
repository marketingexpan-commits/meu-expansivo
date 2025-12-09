import React, { useState } from 'react'; 
import { Student, GradeEntry, Teacher, Subject } from '../types'; 
import { getStudyTips } from '../services/geminiService';
import { Button } from './Button';
import { SchoolLogo } from './SchoolLogo';

// --- DADOS DAS UNIDADES (Definidos localmente) ---
const UNITS_DATA: Record<string, { address: string; cep: string; phone: string; email: string; cnpj: string }> = {
  'Zona Norte': {
    address: 'Rua Desportista José Augusto de Freitas, 50 - Pajuçara, Natal - RN',
    cep: '59133-400',
    phone: '(84) 3661-4742',
    email: 'contato.zn@expansivo.com.br',
    cnpj: '08.693.673/0001-95'
  },
  'Boa Sorte': {
    address: 'Av. Boa Sorte, 265 - Nossa Senhora da Apresentação, Natal - RN',
    cep: '59114-250', 
    phone: '(84) 3661-4742',
    email: 'contato.bs@expansivo.com.br',
    cnpj: '08.693.673/0002-76'
  },
  'Extremoz': {
    address: 'Rua do Futebol, 32 - Estivas, Extremoz - RN',
    cep: '59575-000',
    phone: '(84) 98186-3522',
    email: 'expansivoextremoz@gmail.com',
    cnpj: '08.693.673/0003-57'
  },
  'Quintas': {
    address: 'Rua Coemaçu, 1045 - Quintas, Natal - RN',
    cep: '59035-060',
    phone: '(84) 3653-1063',
    email: 'contato.quintas@expansivo.com.br',
    cnpj: '08.693.673/0004-38'
  }
};

const DEFAULT_UNIT_DATA = {
  address: 'Expansivo Rede de Ensino - Matriz',
  cep: '59000-000',
  phone: '(84) 3232-0000',
  email: 'contato@expansivo.com.br',
  cnpj: '00.000.000/0001-00'
};

interface StudentDashboardProps {
  student: Student;
  grades: GradeEntry[];
  teachers?: Teacher[]; 
  onLogout: () => void;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({ student, grades, teachers = [], onLogout }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalContent, setModalContent] = useState({ title: '', tip: '' });
  const [isLoadingAI, setIsLoadingAI] = useState(false);

  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1; 
  const semester = currentMonth >= 7 ? 2 : 1;
  const headerText = `Boletim Escolar ${currentYear}.${semester}`;

  const studentGrades = (grades || []).filter(g => g.studentId === student.id);
  const currentUnitInfo = UNITS_DATA[student.unit] || DEFAULT_UNIT_DATA;

  const formatGrade = (grade: number | null | undefined) => (grade !== null && grade !== undefined && grade !== 0) ? grade.toFixed(1) : '-';
  
  const getStatusColor = (status: 'Aprovado' | 'Recuperação' | 'Reprovado') => {
    switch (status) {
      case 'Aprovado': return 'bg-green-50 text-green-700 border-green-200';
      case 'Recuperação': return 'bg-yellow-50 text-yellow-700 border-yellow-200';
      default: return 'bg-red-50 text-red-700 border-red-200';
    }
  };

  const getTeacherPhone = (subjectName: string) => {
      // Prioriza professor da mesma unidade
      const teacher = teachers.find(t => 
        t.subjects && 
        t.subjects.includes(subjectName as any) &&
        t.unit === student.unit
      );
      
      // Fallback
      const fallbackTeacher = teachers.find(t => t.subjects && t.subjects.includes(subjectName as any));
      
      return teacher ? teacher.phoneNumber : fallbackTeacher?.phoneNumber;
  };

  // Helper para obter o nome do professor da matéria
  const getTeacherName = (subjectName: string) => {
      // Procura um professor que lecione a matéria E pertença à mesma unidade do aluno (idealmente)
      // Como o mock atual pode não ter essa granularidade perfeita, pegamos o primeiro que ensina a matéria na unidade
      const teacher = teachers.find(t => 
        t.subjects && 
        t.subjects.includes(subjectName as any) &&
        t.unit === student.unit 
      );
      
      // Fallback: se não achar na unidade, pega qualquer um que ensine a matéria (para compatibilidade com dados mockados antigos)
      const fallbackTeacher = teachers.find(t => t.subjects && t.subjects.includes(subjectName as any));
      
      return teacher ? teacher.name : (fallbackTeacher ? fallbackTeacher.name : 'Professor não atribuído');
  };

  const handleGetHelp = async (grade: GradeEntry) => {
    if (!grade.difficultyTopic) return;
    setModalContent({ title: `Tutor IA: ${grade.subject}`, tip: '' });
    setIsModalOpen(true);
    setIsLoadingAI(true);
    try {
        const tips = await getStudyTips(grade.subject as Subject, grade.difficultyTopic, student.gradeLevel);
        setModalContent({ title: `Tutor IA: ${grade.subject}`, tip: tips });
    } catch (error) {
        setModalContent({ title: 'Erro', tip: "Não foi possível conectar ao tutor IA no momento." });
    } finally {
        setIsLoadingAI(false);
    }
  };

  const handleDownloadPDF = () => {
    setTimeout(() => {
        window.print();
    }, 100);
  };

  // 🛑 CORREÇÃO APLICADA AQUI 🛑: Inclui a faixa de notas altas para garantir que as mensagens de incentivo apareçam em 100% dos casos.
  const supportNeededGrades = studentGrades.filter(g => {
      const media = g.mediaAnual;
      const isLowGrade = media < 7.0 && g.situacaoFinal !== 'Aprovado';
      const isWarningGrade = media >= 7.0 && media <= 8.5;
      const isHighGrade = media > 8.5; // <-- NOVO: Inclui de 8.6 até 10.0
      const hasDifficulty = g.difficultyTopic && g.difficultyTopic.length > 5;

      // Retorna TRUE se for baixa, média, alta OU tiver dificuldade identificada
      return isLowGrade || isWarningGrade || isHighGrade || hasDifficulty;
  });

  return (
    <div className="p-6 bg-gray-100 min-h-screen print:p-0 print:bg-white"> 
      <div className="max-w-7xl mx-auto bg-white shadow-lg rounded-lg p-6 print:shadow-none print:w-full">
        {/* ... Header and Print Section ... */}
        <div className="flex justify-between items-center mb-6 border-b pb-4 print:hidden">
          <div className="flex items-center gap-3">
             <SchoolLogo variant="header" />
             <h1 className="text-2xl font-bold text-gray-800">Meu Expansivo</h1>
          </div>
          <Button variant="secondary" onClick={onLogout}>Sair</Button>
        </div>

        {/* --- NOVO: CARD DE ANÚNCIOS --- */}
        <div className="mb-8 print:hidden">
            <div className="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-lg shadow-md p-6 text-white">
                <div className="flex items-start gap-4">
                    <div className="hidden sm:flex items-center justify-center bg-white/20 rounded-full p-3 backdrop-blur-sm">
                        <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
                        </svg>
                    </div>
                    <div>
                        <h3 className="text-lg font-bold mb-2">Mural de Avisos</h3>
                        <p className="text-blue-100 text-sm leading-relaxed">
                            📢 <strong>Matrículas Abertas para 2026!</strong> Garanta sua vaga com condições especiais até o final do mês. 
                            Não deixe para a última hora! Procure a secretaria da sua unidade.
                        </p>
                    </div>
                </div>
            </div>
        </div>

        {/* --- ÁREA DE IMPRESSÃO (CABEÇALHO) --- */}
        <div className="mb-8 border-b-2 border-blue-900 pb-4">
            <div className="flex justify-between items-start">
                <div className="flex items-center gap-4">
                    <div className="print:block hidden w-20">
                        <SchoolLogo variant="login" />
                    </div>
                    <div>
                        <h2 className="text-2xl font-extrabold text-blue-800 uppercase tracking-wide">EXPANSIVO REDE DE ENSINO</h2>
                        <h3 className="text-lg font-bold text-gray-700 uppercase">UNIDADE: {student.unit}</h3>
                        
                        <div className="mt-2 text-xs text-gray-500 space-y-0.5 font-medium">
                            <p>{currentUnitInfo.address} - CEP: {currentUnitInfo.cep}</p>
                            <p>CNPJ: {currentUnitInfo.cnpj}</p>
                            <p>Tel: {currentUnitInfo.phone} | E-mail: {currentUnitInfo.email}</p>
                        </div>
                    </div>
                </div>
                <div className="text-right">
                    <h4 className="text-xl font-bold text-gray-800 uppercase">{headerText}</h4>
                    <p className="text-xs text-gray-500 mt-1">Emissão: {new Date().toLocaleDateString('pt-BR')}</p>
                </div>
            </div>

            <div className="mt-6 p-4 bg-gray-50 rounded-lg border border-gray-200 grid grid-cols-2 gap-y-2 gap-x-8 text-sm">
                <div>
                    <span className="font-bold text-gray-600 uppercase text-xs block">Aluno</span>
                    <span className="font-bold text-gray-900 text-lg">{student.name}</span>
                </div>
                <div>
                    <span className="font-bold text-gray-600 uppercase text-xs block">Matrícula</span>
                    <span className="font-mono text-gray-900">{student.code}</span>
                </div>
                <div>
                    <span className="font-bold text-gray-600 uppercase text-xs block">Série/Ano</span>
                    <span className="text-gray-900">{student.gradeLevel}</span>
                </div>
                <div>
                    <span className="font-bold text-gray-600 uppercase text-xs block">Turma/Turno</span>
                    <span className="text-gray-900">{student.schoolClass} - {student.shift}</span>
                </div>
            </div>
        </div>
        
        <div className="mb-6 flex justify-end print:hidden">
            <Button 
                type="button"
                onClick={handleDownloadPDF} 
                className="flex items-center gap-2 cursor-pointer shadow-md hover:shadow-lg active:scale-95 transition-all"
            >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"></path></svg>
                Baixar Boletim (PDF)
            </Button>
        </div>
        
        {/* --- TABELA DETALHADA --- */}
        <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 border border-gray-300 text-sm">
                <thead className="bg-blue-50 print:bg-gray-100">
                    <tr>
                        <th rowSpan={2} className="px-3 py-3 text-left font-bold text-gray-700 uppercase border-r border-gray-300 w-40">Disciplina</th>
                        {[1, 2, 3, 4].map(num => (
                            <th key={num} colSpan={4} className="px-1 py-2 text-center font-bold text-gray-700 uppercase border-r border-gray-300">
                                {num}º Bim
                            </th>
                        ))}
                        <th rowSpan={2} className="px-2 py-3 text-center font-bold text-gray-700 uppercase border-r border-gray-300 w-16 text-[10px] leading-tight">Média<br/>Anual</th>
                        <th rowSpan={2} className="px-2 py-3 text-center font-bold text-red-700 uppercase border-r border-gray-300 bg-red-50 w-16 text-[10px] leading-tight">Rec.<br/>Final</th>
                        <th rowSpan={2} className="px-2 py-3 text-center font-bold text-blue-900 uppercase border-r border-gray-300 bg-blue-100 w-16 text-[10px] leading-tight">Média<br/>Final</th>
                        <th rowSpan={2} className="px-2 py-3 text-center font-bold text-gray-700 uppercase w-20 text-[10px]">Situação</th>
                    </tr>
                    <tr className="bg-blue-50 print:bg-gray-100 text-[10px]">
                        {[1, 2, 3, 4].map(num => (
                            <React.Fragment key={num}>
                                <th className="px-1 py-1 text-center border-r border-gray-300 font-semibold text-gray-600" title="Nota">N{num}</th>
                                <th className="px-1 py-1 text-center border-r border-gray-300 font-semibold text-gray-600" title="Recuperação">R{num}</th>
                                <th className="px-1 py-1 text-center border-r border-gray-300 font-bold text-blue-900 bg-blue-50" title="Média">M{num}</th>
                                <th className="px-1 py-1 text-center border-r border-gray-300 font-semibold text-gray-600" title="Faltas">F{num}</th>
                            </React.Fragment>
                        ))}
                    </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                    {studentGrades.map((grade) => (
                        <tr key={grade.id} className="hover:bg-gray-50 transition-colors border-b border-gray-300">
                            <td className="px-3 py-2 font-bold text-gray-900 border-r border-gray-300 text-xs">
                                <span className="uppercase block">{grade.subject}</span>
                                {/* ADICIONADO: NOME DO PROFESSOR */}
                                <span className="text-[10px] text-gray-500 font-normal mt-0.5 block italic truncate max-w-[150px]">
                                    Prof. {getTeacherName(grade.subject)}
                                </span>
                            </td>
                            {['bimester1', 'bimester2', 'bimester3', 'bimester4'].map((key) => {
                                const bData = grade.bimesters[key as keyof typeof grade.bimesters];
                                return (
                                    <React.Fragment key={key}>
                                        <td className="px-1 py-2 text-center text-gray-600 border-r border-gray-300 text-xs">{formatGrade(bData.nota)}</td>
                                        <td className="px-1 py-2 text-center text-gray-600 border-r border-gray-300 text-xs">{formatGrade(bData.recuperacao)}</td>
                                        <td className="px-1 py-2 text-center text-black font-bold bg-gray-50 border-r border-gray-300 text-xs">{formatGrade(bData.media)}</td>
                                        <td className="px-1 py-2 text-center text-gray-500 border-r border-gray-300 text-xs">{bData.faltas || ''}</td>
                                    </React.Fragment>
                                );
                            })}
                            <td className="px-1 py-2 text-center font-bold text-gray-700 border-r border-gray-300 bg-gray-50 text-sm">{formatGrade(grade.mediaAnual)}</td>
                            <td className="px-1 py-2 text-center font-bold text-red-600 border-r border-gray-300 bg-red-50 text-sm">{formatGrade(grade.recuperacaoFinal)}</td>
                            <td className="px-1 py-2 text-center font-extrabold text-blue-900 border-r border-gray-300 bg-blue-50 text-sm">{formatGrade(grade.mediaFinal)}</td>
                            <td className="px-1 py-2 text-center align-middle">
                                <span className={`inline-block w-full py-0.5 rounded text-[9px] uppercase font-bold border ${
                                    grade.situacaoFinal === 'Aprovado' ? 'bg-green-50 text-green-700 border-green-200' : 
                                    grade.situacaoFinal === 'Recuperação' ? 'bg-yellow-50 text-yellow-700 border-yellow-200' : 
                                    'bg-red-50 text-red-700 border-red-200'
                                }`}>
                                    {grade.situacaoFinal}
                                </span>
                            </td>
                        </tr>
                    ))}
                    {studentGrades.length === 0 && (
                        <tr><td colSpan={21} className="px-6 py-8 text-center text-gray-500 italic">Nenhuma nota lançada para este período letivo.</td></tr>
                    )}
                </tbody>
            </table>
        </div>

        {/* --- RODAPÉ DE ASSINATURAS (APENAS IMPRESSÃO) --- */}
        <div className="hidden print:flex mt-16 pt-8 border-t border-gray-400 justify-between items-end">
            <div className="text-center w-64">
                <div className="border-b border-black mb-2"></div>
                <p className="text-xs uppercase font-bold">Secretaria Escolar</p>
            </div>
            <div className="text-center w-64">
                <div className="border-b border-black mb-2"></div>
                <p className="text-xs uppercase font-bold">Responsável do Aluno</p>
            </div>
        </div>
        
        {/* --- SUPPORT CENTER (CENTRO DE SUPORTE) --- */}
        {supportNeededGrades.length > 0 && (
            <div className="mt-8 print:hidden">
                <h3 className="text-xl font-bold mb-4 text-gray-800 border-b border-gray-200 pb-2">
                    <span className="mr-2">🆘</span> Centro de Suporte ao Aluno
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {supportNeededGrades.map((grade) => {
                        const teacherPhone = getTeacherPhone(grade.subject);
                        const media = grade.mediaAnual;
                        const hasDifficulty = grade.difficultyTopic && grade.difficultyTopic.trim().length > 5;
                        const isLowGrade = media < 7.0 && grade.situacaoFinal !== 'Aprovado';
                        
                        let statusConfig = {
                            color: 'border-l-gray-300',
                            badge: '',
                            badgeColor: '',
                            message: '',
                            showButtons: false
                        };

                        if (isLowGrade) {
                            statusConfig = {
                                color: 'border-l-red-500',
                                badge: 'Atenção',
                                badgeColor: 'bg-red-100 text-red-800',
                                message: 'Nota abaixo da média. Recomendamos reforço.',
                                showButtons: true
                            };
                        } else if (media >= 7.0 && media <= 8.5) {
                            statusConfig = {
                                color: 'border-l-blue-400',
                                badge: 'Bom',
                                badgeColor: 'bg-blue-100 text-blue-800',
                                message: 'Bom trabalho! Você atingiu a média e pode evoluir ainda mais. 🚀',
                                showButtons: false
                            };
                        } else if (media >= 8.6 && media <= 9.5) {
                            statusConfig = {
                                 color: 'border-l-green-500',
                                 badge: 'Ótimo',
                                 badgeColor: 'bg-green-100 text-green-800',
                                 message: 'Ótimo trabalho! Sua nota mostra que você está no caminho certo. Continue brilhando! ⭐',
                                 showButtons: false
                            };
                        } else if (media > 9.5) {
                             statusConfig = {
                                 color: 'border-l-purple-500',
                                 badge: 'Excelente',
                                 badgeColor: 'bg-purple-100 text-purple-800',
                                 message: 'Uau! Resultado extraordinário! Sua dedicação está fazendo toda a diferença. 🏆',
                                 showButtons: false
                            };
                        }

                        // Sanitize phone for WA
                        const waPhone = teacherPhone ? teacherPhone.replace(/\D/g, '') : '';

                        return (
                            <div key={grade.id} className={`p-5 border-l-4 rounded-lg bg-white shadow-md transition-shadow hover:shadow-lg ${statusConfig.color}`}>
                                <div className="flex justify-between items-start mb-2">
                                    <h4 className="text-lg font-bold text-gray-800">{grade.subject}</h4>
                                    {statusConfig.badge && (
                                        <span className={`${statusConfig.badgeColor} text-xs font-bold px-2 py-1 rounded`}>
                                            {statusConfig.badge}
                                        </span>
                                    )}
                                </div>
                                
                                <div className="mb-4 space-y-2">
                                    {hasDifficulty && (
                                        <p className="text-sm text-gray-600 bg-gray-50 p-2 rounded border border-gray-100">
                                            <span className="font-bold text-gray-700 block mb-1">🔍 Dificuldade Identificada:</span> 
                                            "{grade.difficultyTopic}"
                                        </p>
                                    )}
                                    {statusConfig.message && (
                                        <p className="text-sm text-gray-500 italic font-medium">
                                            {statusConfig.message}
                                        </p>
                                    )}
                                </div>

                                <div className="flex gap-3 mt-auto">
                                    {/* Botão Tutor IA - SÓ SE TIVER DIFICULDADE OBSERVADA */}
                                    {hasDifficulty && (
                                        <button 
                                            onClick={() => handleGetHelp(grade)}
                                            className="flex-1 bg-gradient-to-r from-blue-500 to-indigo-600 text-white hover:from-blue-600 hover:to-indigo-700 py-2.5 rounded-md text-sm font-bold flex items-center justify-center transition-all shadow-sm"
                                        >
                                            <span className="mr-2 text-lg">🤖</span> Ajuda da IA
                                        </button>
                                    )}

                                    {/* Botão WhatsApp - SÓ SE FOR NOTA BAIXA E TIVER TELEFONE */}
                                    {statusConfig.showButtons && teacherPhone && (
                                        <a 
                                            href={`https://wa.me/${waPhone}?text=Olá, sou o aluno(a) ${student.name}. Estou com dificuldades em ${grade.subject} e gostaria de tirar dúvidas.`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="flex-1 bg-green-500 text-white hover:bg-green-600 py-2.5 rounded-md text-sm font-bold flex items-center justify-center transition-colors shadow-sm"
                                        >
                                            <svg className="w-5 h-5 mr-2" fill="currentColor" viewBox="0 0 24 24"><path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.017-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/></svg>
                                            Falar com Professor
                                        </a>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        )}

        {/* --- MODAL DO TUTOR IA --- */}
        {isModalOpen && (
          <div className="fixed inset-0 bg-gray-900 bg-opacity-75 flex items-center justify-center z-50 print:hidden p-4">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col animate-fade-in-up"> 
              <div className="flex justify-between items-center p-6 border-b border-gray-100 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-t-xl">
                  <div>
                      <h3 className="text-xl font-extrabold text-gray-800 flex items-center">
                          <span className="text-2xl mr-2">🤖</span> Tutor Inteligente
                      </h3>
                      <p className="text-sm text-gray-500 mt-1">{modalContent.title}</p>
                  </div>
                  <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600 transition-colors p-2 rounded-full hover:bg-white/50">
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                  </button>
              </div>
              <div className="p-6 overflow-y-auto flex-grow bg-gray-50/50">
                    {isLoadingAI ? (
                        <div className="flex flex-col items-center justify-center h-64 space-y-4">
                            <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-200 border-t-blue-600"></div>
                            <p className="text-blue-600 font-medium animate-pulse">Analisando sua dificuldade e gerando dicas...</p>
                        </div>
                    ) : (
                        <div className="prose prose-blue max-w-none">
                          <div className="bg-white p-6 rounded-lg shadow-sm border border-gray-100 text-gray-700 leading-relaxed whitespace-pre-wrap"
                               dangerouslySetInnerHTML={{ __html: modalContent.tip.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br/>') }} 
                          />
                        </div>
                    )}
              </div>
              <div className="p-4 border-t border-gray-100 bg-white rounded-b-xl flex justify-end">
                  <Button onClick={() => setIsModalOpen(false)} className="px-6">Entendi, vou estudar!</Button>
              </div>
            </div>
          </div>
        )}
      
    </div>
  );
};