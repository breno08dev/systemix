# Sistema de Gestão de Barbearia

Sistema completo para gestão de barbearia com tema dark moderno, desenvolvido em React + TypeScript + Firebase.

## Funcionalidades

### 🔐 Sistema de Autenticação
- Login separado por tipo de usuário (Admin, Barbeiro, Cliente)
- Registro de novos clientes
- Autenticação segura via Firebase Auth

### 👨‍💼 Dashboard Administrativo
- Visão geral financeira e operacional
- Gestão completa de barbeiros, clientes e serviços
- Relatórios detalhados de faturamento e comissões
- Controle de agenda e horários de funcionamento

### ✂️ Dashboard do Barbeiro
- Agenda personalizada com horários do dia
- Relatórios de ganhos e comissões
- Histórico de serviços realizados
- Gestão de próprios agendamentos

### 📅 Dashboard do Cliente
- Agendamento intuitivo com calendário dinâmico
- Seleção de barbeiro e serviço
- Histórico de agendamentos
- Confirmações automáticas

## Tecnologias Utilizadas

- **Frontend**: React 18 + TypeScript
- **Styling**: Tailwind CSS
- **Routing**: React Router DOM
- **Forms**: React Hook Form + Yup
- **Database**: Firebase Firestore
- **Authentication**: Firebase Auth
- **Icons**: Lucide React
- **Notifications**: React Hot Toast
- **Date Handling**: date-fns

## Configuração do Firebase

1. Crie um projeto no [Firebase Console](https://console.firebase.google.com)
2. Ative Authentication e Firestore Database
3. Copie as credenciais do projeto
4. Substitua as configurações em `src/config/firebase.ts`

## Estrutura do Banco de Dados

### Collections:
- `users` - Usuários (admin, barbeiro, cliente)
- `services` - Serviços oferecidos
- `products` - Produtos (opcional)
- `appointments` - Agendamentos
- `financial_reports` - Relatórios financeiros

## Design System

### Cores:
- **Primary**: Tons de azul escuro (#1E3A8A, #1E40AF)
- **Background**: Preto e cinza escuro (#0F0F0F, #1F2937)
- **Accent**: Verde para sucesso, vermelho para erro
- **Text**: Branco e tons de cinza

### Tipografia:
- Sistema de fontes nativo do Tailwind
- Hierarquia clara com 3 pesos máximo
- Espaçamento de linha otimizado (150% body, 120% headings)

### Layout:
- Sistema de espaçamento 8px
- Design responsivo (mobile-first)
- Micro-interações suaves
- Componentes modulares e reutilizáveis

## Próximos Passos

1. Configure o Firebase
2. Teste o login com diferentes tipos de usuário
3. Cadastre serviços e barbeiros
4. Implemente as funcionalidades restantes conforme necessário