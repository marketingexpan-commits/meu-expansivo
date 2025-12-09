
// src/App.tsx

import React, { useState, useEffect } from 'react';
import { UserRole, UserSession, Student, Teacher, GradeEntry, Admin } from './types';
import { MOCK_STUDENTS, MOCK_TEACHERS, MOCK_ADMINS, FINAL_GRADES_CALCULATED, ALLOW_MOCK_LOGIN } from './constants';
import { Login } from './components/Login';
import { StudentDashboard } from './components/StudentDashboard';
import { TeacherDashboard } from './components/TeacherDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { db } from './firebaseConfig';

const App: React.FC = () => {
  const [session, setSession] = useState<UserSession>({ role: UserRole.NONE, user: null });
  
  const [grades, setGrades] = useState<GradeEntry[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [admins, setAdmins] = useState<Admin[]>([]);

  const [loginError, setLoginError] = useState<string>('');
  
  // Controle de carregamento individual
  const [initialLoad, setInitialLoad] = useState({
    students: false,
    teachers: false,
    admins: false,
    grades: false
  });

  const [isSeeding, setIsSeeding] = useState(false);

  // --- SINCRONIZAÇÃO COM FIREBASE (REAL-TIME COM FALLBACK) ---
  useEffect(() => {
    // Escuta mudanças na coleção de Estudantes
    const unsubStudents = db.collection('students').onSnapshot((snapshot) => {
      const data = snapshot.docs.map(doc => doc.data() as Student);
      setStudents(data);
      setInitialLoad(prev => ({ ...prev, students: true }));
    }, (error) => {
       if (ALLOW_MOCK_LOGIN) {
           console.warn("Backend inacessível ou sem permissão. Usando dados Mock para Alunos.");
           setStudents(MOCK_STUDENTS); 
       } else {
           console.error("Erro ao carregar alunos:", error);
       }
       setInitialLoad(prev => ({ ...prev, students: true }));
    });

    // Escuta mudanças na coleção de Professores
    const unsubTeachers = db.collection('teachers').onSnapshot((snapshot) => {
      const data = snapshot.docs.map(doc => doc.data() as Teacher);
      setTeachers(data);
      setInitialLoad(prev => ({ ...prev, teachers: true }));
    }, (error) => {
        if (ALLOW_MOCK_LOGIN) {
            console.warn("Backend inacessível ou sem permissão. Usando dados Mock para Professores.");
            setTeachers(MOCK_TEACHERS);
        } else {
            console.error("Erro ao carregar professores:", error);
        }
        setInitialLoad(prev => ({ ...prev, teachers: true }));
    });

    // Escuta mudanças na coleção de Admins
    const unsubAdmins = db.collection('admins').onSnapshot((snapshot) => {
      const data = snapshot.docs.map(doc => doc.data() as Admin);
      setAdmins(data);
      setInitialLoad(prev => ({ ...prev, admins: true }));
    }, (error) => {
        if (ALLOW_MOCK_LOGIN) {
            console.warn("Backend inacessível ou sem permissão. Usando dados Mock para Admins.");
            setAdmins(MOCK_ADMINS);
        } else {
            console.error("Erro ao carregar admins:", error);
        }
        setInitialLoad(prev => ({ ...prev, admins: true }));
    });

    // Escuta mudanças na coleção de Notas
    const unsubGrades = db.collection('grades').onSnapshot((snapshot) => {
      const data = snapshot.docs.map(doc => doc.data() as GradeEntry);
      setGrades(data);
      setInitialLoad(prev => ({ ...prev, grades: true }));
    }, (error) => {
        if (ALLOW_MOCK_LOGIN) {
            console.warn("Backend inacessível ou sem permissão. Usando dados Mock para Notas.");
            setGrades(FINAL_GRADES_CALCULATED);
        } else {
            console.error("Erro ao carregar notas:", error);
        }
        setInitialLoad(prev => ({ ...prev, grades: true }));
    });

    // Limpeza dos listeners ao desmontar
    return () => {
      unsubStudents();
      unsubTeachers();
      unsubAdmins();
      unsubGrades();
    };
  }, []);

  // Função auxiliar para popular o banco (apenas se conexão funcionar)
  const seedDatabase = async () => {
      if (!ALLOW_MOCK_LOGIN) return;

      console.log("Iniciando Seed (Carga Inicial)...");
      const batch = db.batch();

      MOCK_ADMINS.forEach(admin => {
          const docRef = db.collection('admins').doc(admin.id);
          batch.set(docRef, admin);
      });

      MOCK_STUDENTS.forEach(student => {
          const docRef = db.collection('students').doc(student.id);
          batch.set(docRef, student);
      });

      MOCK_TEACHERS.forEach(teacher => {
          const docRef = db.collection('teachers').doc(teacher.id);
          batch.set(docRef, teacher);
      });

      FINAL_GRADES_CALCULATED.forEach(grade => {
          const docRef = db.collection('grades').doc(grade.id);
          batch.set(docRef, grade);
      });

      await batch.commit();
      console.log("Seed concluído com sucesso!");
  };

  // --- POPULAR BANCO DE DADOS (SEED) ---
  const isDataReady = initialLoad.students && initialLoad.teachers && initialLoad.admins && initialLoad.grades;

  useEffect(() => {
    const checkAndSeedDatabase = async () => {
        if (isSeeding || !isDataReady) return;
        
        // Se já carregou, a lista está vazia E o modo de teste está permitido
        // Nota: Se o fallback foi ativado no onError, as listas não estarão vazias, o que previne erro no seed.
        if (admins.length === 0 && ALLOW_MOCK_LOGIN) {
            setIsSeeding(true);
            try {
                await seedDatabase();
            } catch (error) {
                // Silencia erro se for permissão negada, pois o app já está em modo fallback
                console.warn("Seed ignorado (Permissões insuficientes ou Backend Offline).");
            } finally {
                setIsSeeding(false);
            }
        }
    };

    checkAndSeedDatabase();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDataReady, admins.length]); 

  // --- RESETAR BANCO DE DADOS (Com Fallback Local) ---
  const handleResetSystem = async () => {
      if (!ALLOW_MOCK_LOGIN) return; 

      if (!window.confirm("Isso apagará TODOS os dados atuais e restaurará os usuários e senhas de teste. Deseja continuar?")) {
          return;
      }
      
      setIsSeeding(true);
      try {
          const collections = ['students', 'teachers', 'admins', 'grades'];
          
          for (const col of collections) {
              const snapshot = await db.collection(col).get();
              if (!snapshot.empty) {
                  const batch = db.batch();
                  snapshot.docs.forEach(doc => batch.delete(doc.ref));
                  await batch.commit();
              }
          }

          await seedDatabase();
          alert("Sistema restaurado! Tente entrar agora.\nAluno: 12345 (Senha: 123)\nAdmin: admin_zn (Senha: admin)");
      } catch (e) {
          console.warn("Erro ao resetar no backend (Modo Offline):", e);
          // Fallback: Restaura estado local
          setStudents(MOCK_STUDENTS);
          setTeachers(MOCK_TEACHERS);
          setAdmins(MOCK_ADMINS);
          setGrades(FINAL_GRADES_CALCULATED);
          alert("Sistema restaurado em Modo Offline (Backend inacessível).");
      } finally {
          setIsSeeding(false);
      }
  };


  // --- FUNÇÕES DE LOGIN ---
  const handleStudentLogin = (code: string, pass: string) => {
    let student = students.find(s => s.code === code);
    
    // Se não achou nos dados carregados (seja do DB ou do fallback do useEffect)
    // Tenta fallback direto do mock se a lista de state estiver vazia (caso extremo)
    if (!student && ALLOW_MOCK_LOGIN && students.length === 0) {
        student = MOCK_STUDENTS.find(s => s.code === code);
    }

    if (student) {
        if (student.password === pass) { 
            if (student.isBlocked) {
                setLoginError('Acesso bloqueado. Entre em contato com a secretaria.');
                return;
            }
            setSession({ role: UserRole.STUDENT, user: student }); 
            setLoginError(''); 
        } else {
            setLoginError('Senha incorreta.'); 
        }
    } else { 
        setLoginError('Código de aluno não encontrado.'); 
    }
  };

  const handleTeacherLogin = (cpf: string, pass: string, unit?: string) => {
    let teacher = teachers.find(t => t.cpf === cpf && t.unit === unit);

    if (!teacher && ALLOW_MOCK_LOGIN && teachers.length === 0) {
        teacher = MOCK_TEACHERS.find(t => t.cpf === cpf && t.unit === unit);
    }

    if (!teacher) {
        const exists = teachers.some(t => t.cpf === cpf);
        if (exists) {
             setLoginError(`Professor não encontrado na unidade ${unit}. Verifique seu cadastro.`);
        } else {
             setLoginError('Professor não encontrado ou CPF inválido.');
        }
        return;
    }
    
    if (teacher.password !== pass) {
        setLoginError('Senha inválida.');
        return;
    }

    setSession({ role: UserRole.TEACHER, user: teacher });
    setLoginError('');
  };
  
  const handleAdminLogin = (user: string, pass: string) => {
    let admin = admins.find(a => a.username === user && a.password === pass);

    if (!admin && ALLOW_MOCK_LOGIN && admins.length === 0) {
        admin = MOCK_ADMINS.find(a => a.username === user && a.password === pass);
    }

    if (admin) { 
        setSession({ role: UserRole.ADMIN, user: admin }); 
        setLoginError(''); 
    } else { 
        setLoginError('Credenciais inválidas.'); 
    }
  }
  
  const handleLogout = () => { setSession({ role: UserRole.NONE, user: null }); setLoginError(''); };

  // --- AÇÕES DO SISTEMA (Com Fallback Local) ---
  
  const handleSaveGrade = async (grade: GradeEntry) => {
      try {
          await db.collection('grades').doc(grade.id).set(grade);
      } catch (error) {
          console.error("Erro ao salvar nota no backend:", error);
          if (ALLOW_MOCK_LOGIN) {
              setGrades(prev => {
                  const idx = prev.findIndex(g => g.id === grade.id);
                  if (idx >= 0) {
                      const newGrades = [...prev];
                      newGrades[idx] = grade;
                      return newGrades;
                  }
                  return [...prev, grade];
              });
              alert("Nota salva localmente (Modo Offline).");
          } else {
              alert("Erro ao salvar nota. Verifique sua conexão.");
          }
      }
  };
  
  // ALUNOS
  const handleAddStudent = async (newStudent: Student) => { 
      try {
        await db.collection('students').doc(newStudent.id).set(newStudent); 
      } catch (e) {
        if(ALLOW_MOCK_LOGIN) setStudents(prev => [...prev, newStudent]);
      }
  };
  const handleEditStudent = async (updatedStudent: Student) => { 
      try {
        await db.collection('students').doc(updatedStudent.id).set(updatedStudent); 
      } catch (e) {
        if(ALLOW_MOCK_LOGIN) setStudents(prev => prev.map(s => s.id === updatedStudent.id ? updatedStudent : s));
      }
  };
  const handleDeleteStudent = async (studentId: string) => { 
      try {
        await db.collection('students').doc(studentId).delete();
      } catch (e) {
        if(ALLOW_MOCK_LOGIN) setStudents(prev => prev.filter(s => s.id !== studentId));
      }
  };
  const handleToggleBlockStudent = async (studentId: string) => {
      const student = students.find(s => s.id === studentId);
      if (student) {
          const updated = { ...student, isBlocked: !student.isBlocked };
          try {
            await db.collection('students').doc(studentId).set(updated);
          } catch (e) {
            if(ALLOW_MOCK_LOGIN) setStudents(prev => prev.map(s => s.id === studentId ? updated : s));
          }
      }
  };

  // PROFESSORES
  const handleAddTeacher = async (newTeacher: Teacher) => { 
      try {
        await db.collection('teachers').doc(newTeacher.id).set(newTeacher); 
      } catch (e) {
        if(ALLOW_MOCK_LOGIN) setTeachers(prev => [...prev, newTeacher]);
      }
  };
  const handleEditTeacher = async (updatedTeacher: Teacher) => { 
      try {
        await db.collection('teachers').doc(updatedTeacher.id).set(updatedTeacher); 
      } catch (e) {
        if(ALLOW_MOCK_LOGIN) setTeachers(prev => prev.map(t => t.id === updatedTeacher.id ? updatedTeacher : t));
      }
  };
  const handleDeleteTeacher = async (teacherId: string) => { 
      try {
        await db.collection('teachers').doc(teacherId).delete(); 
      } catch (e) {
        if(ALLOW_MOCK_LOGIN) setTeachers(prev => prev.filter(t => t.id !== teacherId));
      }
  };

  // ADMINS
  const handleAddAdmin = async (newAdmin: Admin) => { 
      try {
        await db.collection('admins').doc(newAdmin.id).set(newAdmin); 
      } catch (e) {
        if(ALLOW_MOCK_LOGIN) setAdmins(prev => [...prev, newAdmin]);
      }
  };
  const handleEditAdmin = async (updatedAdmin: Admin) => { 
      try {
        await db.collection('admins').doc(updatedAdmin.id).set(updatedAdmin); 
      } catch (e) {
        if(ALLOW_MOCK_LOGIN) setAdmins(prev => prev.map(a => a.id === updatedAdmin.id ? updatedAdmin : a));
      }
  };
  const handleDeleteAdmin = async (adminId: string) => { 
      try {
        await db.collection('admins').doc(adminId).delete(); 
      } catch (e) {
        if(ALLOW_MOCK_LOGIN) setAdmins(prev => prev.filter(a => a.id !== adminId));
      }
  };


  if (!isDataReady) {
      return (
          <div className="min-h-screen flex items-center justify-center bg-gray-100 flex-col">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-900 mb-4"></div>
              <p className="text-gray-600 font-semibold">Conectando ao banco de dados...</p>
              <p className="text-xs text-gray-400 mt-2">Caso demore, o modo offline será ativado.</p>
          </div>
      );
  }

  // --- RENDERIZAÇÃO FINAL ---

  if (session.role === UserRole.NONE) {
    return (
      <Login 
        onLoginStudent={handleStudentLogin} 
        onLoginTeacher={handleTeacherLogin} 
        onLoginAdmin={handleAdminLogin}
        onResetSystem={handleResetSystem} 
        error={loginError} 
        adminsList={admins} 
      />
    );
  }

  if (session.role === UserRole.STUDENT && session.user) {
    return (
      <StudentDashboard 
        student={session.user as Student} 
        grades={grades} 
        teachers={teachers} 
        onLogout={handleLogout} 
      />
    );
  }

  if (session.role === UserRole.TEACHER && session.user) {
    return (
      <TeacherDashboard 
        teacher={session.user as Teacher} 
        students={students}
        grades={grades} 
        onSaveGrade={handleSaveGrade} 
        onLogout={handleLogout} 
      />
    );
  }

  if (session.role === UserRole.ADMIN && session.user) {
    return (
      <AdminDashboard 
        admin={session.user as Admin} 
        students={students} 
        teachers={teachers}
        admins={admins}
        onAddStudent={handleAddStudent} 
        onEditStudent={handleEditStudent} 
        onDeleteStudent={handleDeleteStudent} 
        onToggleBlockStudent={handleToggleBlockStudent} 
        onAddTeacher={handleAddTeacher} 
        onEditTeacher={handleEditTeacher} 
        onDeleteTeacher={handleDeleteTeacher}
        onAddAdmin={handleAddAdmin}
        onEditAdmin={handleEditAdmin}
        onDeleteAdmin={handleDeleteAdmin}
        onLogout={handleLogout} 
      />
    );
  }

  return <div>Erro inesperado no estado da aplicação.</div>;
};

export default App;
