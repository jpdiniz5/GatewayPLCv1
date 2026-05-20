# PLC Gateway — Manual do Usuário e Configuração

**Versão:** 1.0.0  
**Desenvolvido por:** João Paulo Diniz  
**Contato:** jpdiniz5@gmail.com | (49) 99120-8836

---

## Sumário

1. [Visão Geral](#1-visão-geral)
2. [Requisitos](#2-requisitos)
3. [Instalação](#3-instalação)
4. [Configuração do Ambiente (.env)](#4-configuração-do-ambiente-env)
5. [Configuração de Dispositivos e Tags (gateway_config.yaml)](#5-configuração-de-dispositivos-e-tags-gateway_configyaml)
   - 5.1 [Dispositivo Siemens S7 (Snap7)](#51-dispositivo-siemens-s7-snap7)
   - 5.2 [Dispositivo Modbus TCP](#52-dispositivo-modbus-tcp)
   - 5.3 [Dispositivo MQTT](#53-dispositivo-mqtt)
   - 5.4 [Configuração de Alarmes](#54-configuração-de-alarmes)
6. [Tipos de Dados Suportados](#6-tipos-de-dados-suportados)
7. [Endereçamento Siemens S7](#7-endereçamento-siemens-s7)
8. [Endereçamento Modbus](#8-endereçamento-modbus)
9. [Usando a Interface Web](#9-usando-a-interface-web)
   - 9.1 [Login](#91-login)
   - 9.2 [Dashboard](#92-dashboard)
   - 9.3 [Dispositivos](#93-dispositivos)
   - 9.4 [Tags](#94-tags)
   - 9.5 [Gráficos em Tempo Real](#95-gráficos-em-tempo-real)
   - 9.6 [Alarmes & Logs](#96-alarmes--logs)
   - 9.7 [Relatórios PDF](#97-relatórios-pdf)
   - 9.8 [Gerenciamento de Usuários](#98-gerenciamento-de-usuários)
10. [Perfis de Acesso](#10-perfis-de-acesso)
11. [Deploy com Docker](#11-deploy-com-docker)
12. [API REST — Referência Rápida](#12-api-rest--referência-rápida)
13. [Solução de Problemas](#13-solução-de-problemas)

---

## 1. Visão Geral

O **PLC Gateway** é um sistema SCADA (Supervisory Control and Data Acquisition) para monitoramento e controle de CLPs industriais em tempo real. Permite:

- Conectar CLPs Siemens via **Snap7** (S7-200/300/400/1200/1500)
- Conectar dispositivos via **Modbus TCP**
- Conectar brokers **MQTT**
- Monitorar variáveis (tags) com atualização em tempo real via WebSocket
- Configurar **alarmes** de limite alto/baixo com severidade
- Gerar **relatórios em PDF** com histórico de tags
- Gerenciar **usuários** com três níveis de permissão

```
┌─────────────────────────────────────────────────────┐
│                    REDE INDUSTRIAL                   │
│  ┌─────────┐   ┌──────────────┐   ┌──────────────┐  │
│  │ CLP S7  │   │ Dispositivo  │   │ Broker MQTT  │  │
│  │Siemens  │   │  Modbus TCP  │   │              │  │
│  └────┬────┘   └──────┬───────┘   └──────┬───────┘  │
│       │               │                  │           │
│  ─────┴───────────────┴──────────────────┴────────── │
│                    Ethernet / TCP-IP                  │
└────────────────────────┬────────────────────────────┘
                         │
              ┌──────────▼──────────┐
              │    PLC Gateway      │
              │  FastAPI + Python   │
              │  Porta: 8000        │
              └──────────┬──────────┘
                         │
              ┌──────────▼──────────┐
              │  Interface Web      │
              │  React (Browser)    │
              │  http://IP:8000     │
              └─────────────────────┘
```

---

## 2. Requisitos

### Mínimo

| Componente | Versão mínima |
|------------|---------------|
| Python | 3.11+ |
| Node.js | 20+ |
| Memória RAM | 512 MB |
| Sistema | Windows 10/11, Linux, macOS |

### Banco de Dados

| Opção | Descrição |
|-------|-----------|
| **SQLite** (padrão) | Sem instalação adicional. Recomendado para testes e instalações pequenas. Arquivo `gateway.db` criado automaticamente. |
| **MySQL 8.0+** | Recomendado para produção. Use `docker-compose.yml` ou instale manualmente. |

### Rede

- O servidor deve ter **conectividade TCP/IP** com os dispositivos industriais
- Porta **102** liberada para Siemens S7
- Porta **502** liberada para Modbus TCP
- Porta **8000** liberada para acesso à interface web

---

## 3. Instalação

### Método 1 — Script automático (Windows)

```powershell
# No PowerShell como Administrador:
cd C:\caminho\do\projeto\GatewayPLCv1
.\install.ps1
```

O script instala dependências Python, cria o ambiente virtual e instala pacotes npm.

### Método 2 — Manual

```bash
# Backend
cd backend
python -m venv .venv

# Windows:
.venv\Scripts\pip install -r requirements.txt

# Linux/macOS:
.venv/bin/pip install -r requirements.txt

# Copiar configuração
cp .env.example .env
# Edite o .env com suas configurações

# Frontend
cd ../frontend
npm install
npm run build        # Gera os arquivos em ../backend/static/
```

### Iniciando o Sistema

```bash
# Terminal único — backend serve também o frontend compilado:
cd backend

# Windows:
.venv\Scripts\python main.py

# Linux/macOS:
.venv/bin/python main.py
```

Acesse: **http://localhost:8000**  
Login padrão: `admin` / `admin123`

> **Desenvolvimento com hot-reload no frontend:**
> ```bash
> # Terminal 2:
> cd frontend
> npm run dev        # Frontend em http://localhost:5173
> ```

---

## 4. Configuração do Ambiente (.env)

Copie `.env.example` para `.env` e ajuste as variáveis:

```ini
# ── Aplicação ──────────────────────────────────────────
APP_NAME=PLC Gateway
ENVIRONMENT=production          # development | staging | production
DEBUG=false                     # true = logs detalhados + Swagger UI

# ── API ────────────────────────────────────────────────
API_HOST=0.0.0.0                # 0.0.0.0 = aceita conexões externas
API_PORT=8000
SECRET_KEY=TROQUE-POR-32-CHARS-ALEATORIOS-EM-PRODUCAO
TOKEN_EXPIRE_MINUTES=60         # Sessão expira em 60 minutos

# ── Banco de Dados ─────────────────────────────────────
DB_PROVIDER=sqlite              # sqlite (simples) ou mysql (produção)
DB_SQLITE_PATH=./gateway.db     # Caminho do arquivo SQLite

# Para MySQL, preencha também:
DB_HOST=localhost
DB_PORT=3306
DB_NAME=gateway_plc
DB_USER=gateway
DB_PASSWORD=senha-segura-aqui

# ── Arquivo de Configuração ────────────────────────────
GATEWAY_CONFIG_FILE=gateway_config.yaml

# ── Comunicação PLC ────────────────────────────────────
PLC_DEFAULT_TIMEOUT_MS=5000     # Timeout de conexão (ms)
PLC_RECONNECT_INTERVAL_S=10     # Intervalo de reconexão automática (s)
PLC_WATCHDOG_INTERVAL_S=30      # Watchdog: verifica conexão a cada 30s
PLC_READ_POLL_INTERVAL_MS=500   # Intervalo mínimo de leitura (ms)
PLC_MAX_RETRY=5                 # Tentativas antes de marcar como ERROR

# ── Logs ───────────────────────────────────────────────
LOG_LEVEL=INFO                  # DEBUG | INFO | WARNING | ERROR
LOG_DIR=./logs
```

> **Segurança em produção:** Sempre troque `SECRET_KEY` por uma string aleatória de 32+ caracteres. Use `python -c "import secrets; print(secrets.token_hex(32))"` para gerar.

---

## 5. Configuração de Dispositivos e Tags (gateway_config.yaml)

O arquivo `backend/gateway_config.yaml` é a **fonte principal de configuração** dos dispositivos e tags. Ele é lido na inicialização do sistema. Alterações requerem reinício do serviço.

### Estrutura geral

```yaml
devices:
  - id: identificador_unico      # Sem espaços, usado internamente
    name: "Nome Exibido na Tela"
    protocol: snap7               # snap7 | modbus | mqtt
    ip: 192.168.1.10
    port: 102
    enabled: true                 # false = dispositivo ignorado na inicialização
    description: "Descrição"
    tags:
      - tag_name: nome_da_tag
        # ... campos da tag
```

---

### 5.1 Dispositivo Siemens S7 (Snap7)

```yaml
devices:
  - id: clp_principal
    name: "CLP Principal - S7-1500"
    protocol: snap7
    ip: 192.168.1.10          # IP do CLP
    port: 102                 # Porta ISO-TCP (padrão Siemens)
    rack: 0                   # Rack do CLP (normalmente 0)
    slot: 1                   # Slot da CPU
                              #   S7-300/400: geralmente slot 2
                              #   S7-1200/1500: slot 0 ou 1
    enabled: true
    description: "Linha de produção principal"
    tags:
      # Tag tipo REAL (número de ponto flutuante - 4 bytes)
      - tag_name: pressao_caldeira
        description: "Pressão da Caldeira"
        db_number: 1          # Número do Data Block (DB1)
        byte_offset: 0        # Posição em bytes dentro do DB
        bit_offset: 0         # Não usado para REAL
        data_type: REAL
        unit: "bar"
        scan_rate_ms: 500     # Leitura a cada 500ms
        read_only: true
        alarm_high: 8.5
        alarm_low: 0.5

      # Tag tipo BOOL (bit)
      - tag_name: motor_ligado
        description: "Status Motor"
        db_number: 1
        byte_offset: 20       # Byte 20 do DB1
        bit_offset: 0         # Bit 0 do byte 20 → DB1.DBX20.0
        data_type: BOOL
        unit: ""
        scan_rate_ms: 250
        read_only: false      # Permite escrita via interface

      # Tag tipo INT (inteiro com sinal - 2 bytes)
      - tag_name: velocidade_motor
        description: "Velocidade do Motor"
        db_number: 2
        byte_offset: 10
        bit_offset: 0
        data_type: INT
        unit: "RPM"
        scan_rate_ms: 500
        read_only: false

      # Tag tipo DINT (inteiro longo - 4 bytes)
      - tag_name: contador_pecas
        description: "Contador de Peças"
        db_number: 2
        byte_offset: 14
        data_type: DINT
        unit: "pç"
        scan_rate_ms: 1000
        read_only: true
```

**Parâmetros Rack/Slot por modelo:**

| CLP | Rack | Slot |
|-----|------|------|
| S7-1200 | 0 | 0 |
| S7-1500 | 0 | 0 ou 1 |
| S7-300 | 0 | 2 |
| S7-400 | 0 | 2 (ajustar conforme hardware) |

---

### 5.2 Dispositivo Modbus TCP

```yaml
devices:
  - id: sensor_modbus
    name: "Sensores Modbus - Área 2"
    protocol: modbus
    ip: 192.168.1.20
    port: 502                 # Porta padrão Modbus TCP
    enabled: true
    description: "Rede de sensores Modbus - Caldeira 2"
    tags:
      # Holding Register (4x) — leitura/escrita
      - tag_name: pressao_sensor_1
        description: "Pressão Sensor 1"
        tag_address: "40001"  # Prefixo 4 = Holding Register, endereço 1
        data_type: REAL
        unit: "bar"
        scan_rate_ms: 1000
        read_only: true
        alarm_high: 10.0
        alarm_low: 0.0

      # Input Register (3x) — somente leitura
      - tag_name: temperatura_ambiente
        description: "Temperatura Ambiente"
        tag_address: "30005"  # Prefixo 3 = Input Register, endereço 5
        data_type: REAL
        unit: "°C"
        scan_rate_ms: 2000
        read_only: true

      # Coil (0x) — saída digital, leitura/escrita
      - tag_name: bomba_ligada
        description: "Comando Bomba"
        tag_address: "00001"  # Prefixo 0 = Coil, endereço 1
        data_type: BOOL
        unit: ""
        scan_rate_ms: 500
        read_only: false

      # Discrete Input (1x) — entrada digital, somente leitura
      - tag_name: sensor_fim_curso
        description: "Sensor Fim de Curso"
        tag_address: "10003"  # Prefixo 1 = Discrete Input, endereço 3
        data_type: BOOL
        unit: ""
        scan_rate_ms: 250
        read_only: true
```

**Tabela de prefixos Modbus:**

| Prefixo | Tipo | Acesso | Exemplo |
|---------|------|--------|---------|
| `0xxxx` | Coil (saída digital) | Leitura/Escrita | `00001` |
| `1xxxx` | Discrete Input (entrada digital) | Somente leitura | `10003` |
| `3xxxx` | Input Register (entrada analógica) | Somente leitura | `30005` |
| `4xxxx` | Holding Register (registro analógico) | Leitura/Escrita | `40001` |

---

### 5.3 Dispositivo MQTT

```yaml
devices:
  - id: broker_iot
    name: "Broker MQTT - IoT"
    protocol: mqtt
    ip: 192.168.1.30          # IP do broker MQTT (ex: Mosquitto)
    port: 1883                # Porta padrão MQTT
    enabled: true
    description: "Sensores IoT via MQTT"
    tags:
      - tag_name: temperatura_iot
        description: "Temperatura Sensor IoT"
        tag_address: "sensor/temp/1"   # Tópico MQTT
        data_type: REAL
        unit: "°C"
        scan_rate_ms: 1000
        read_only: true
        alarm_high: 60.0
        alarm_low: -10.0

      - tag_name: umidade_iot
        description: "Umidade Relativa"
        tag_address: "sensor/humidity/1"
        data_type: REAL
        unit: "%"
        scan_rate_ms: 2000
        read_only: true
```

---

### 5.4 Configuração de Alarmes

Alarmes podem ser definidos em qualquer tag com os campos:

```yaml
- tag_name: pressao_caldeira
  # ...
  alarm_high: 8.5           # Alarme quando valor > 8.5
  alarm_low: 0.5            # Alarme quando valor < 0.5
  alarm_severity: WARNING   # WARNING | CRITICAL
  alarm_enabled: true       # false = desativa os alarmes desta tag
```

| Campo | Descrição |
|-------|-----------|
| `alarm_high` | Limite superior. Alarme dispara quando `valor > alarm_high` |
| `alarm_low` | Limite inferior. Alarme dispara quando `valor < alarm_low` |
| `alarm_severity` | `WARNING` (amarelo) ou `CRITICAL` (vermelho) |

> Omitir `alarm_high` ou `alarm_low` desativa aquele limite específico.

---

## 6. Tipos de Dados Suportados

| Tipo | Siemens | Bytes | Faixa | Uso |
|------|---------|-------|-------|-----|
| `BOOL` | DBX | 1 bit | `true` / `false` | Bits, sinalizadores, status |
| `BYTE` | DBB | 1 | 0–255 | Bytes individuais |
| `INT` | DBW | 2 | −32.768 a 32.767 | Valores inteiros com sinal |
| `DINT` | DBD | 4 | −2.147.483.648 a 2.147.483.647 | Contadores grandes |
| `WORD` | DBW | 2 | 0–65.535 | Inteiros sem sinal |
| `DWORD` | DBD | 4 | 0–4.294.967.295 | Valores grandes sem sinal |
| `REAL` | DBD | 4 | ±3.4 × 10³⁸ | Números decimais (float) |
| `STRING` | — | até 256 | texto | Strings Siemens |

---

## 7. Endereçamento Siemens S7

### Lógica de endereçamento

Cada tag aponta para uma posição dentro de um **Data Block (DB)** no CLP.

```
DB[db_number].DB[tipo][byte_offset][.bit_offset]

Exemplos:
  db_number=1, byte_offset=0,  data_type=REAL → DB1.DBD0  (4 bytes: 0,1,2,3)
  db_number=1, byte_offset=4,  data_type=REAL → DB1.DBD4  (4 bytes: 4,5,6,7)
  db_number=1, byte_offset=20, data_type=BOOL, bit_offset=3 → DB1.DBX20.3
  db_number=2, byte_offset=0,  data_type=INT  → DB2.DBW0  (2 bytes: 0,1)
```

### Tamanhos por tipo

| Tipo | Tamanho | Próximo offset disponível |
|------|---------|--------------------------|
| BOOL | 1 bit | mesmo byte (incrementa bit_offset) |
| BYTE | 1 byte | offset + 1 |
| INT / WORD | 2 bytes | offset + 2 |
| DINT / DWORD / REAL | 4 bytes | offset + 4 |
| STRING | até 256 bytes | offset + 256 |

### Exemplo de mapeamento de DB no CLP

```
DB1 (Dados de Processo):
  Offset 0  → REAL  → pressao_caldeira  (bytes 0–3)
  Offset 4  → REAL  → nivel_tanque      (bytes 4–7)
  Offset 8  → REAL  → temperatura       (bytes 8–11)
  Offset 12 → REAL  → flow_rate         (bytes 12–15)
  Offset 16 → INT   → velocidade_motor  (bytes 16–17)
  Offset 18 → INT   → setpoint          (bytes 18–19)
  Offset 20 → BYTE  → flags             (byte 20)
              bit_offset=0 → motor_ligado
              bit_offset=1 → alarme_ativo
              bit_offset=2 → modo_auto
```

> **Importante:** Respeite o alinhamento de dados. REALs e DINTs de 4 bytes devem estar em offsets múltiplos de 2 ou 4 (conforme o compilador do CLP). O Siemens TIA Portal alinha automaticamente os dados nos DBs otimizados — desative a "Otimização de Bloco" no TIA Portal para usar endereçamento absoluto.

---

## 8. Endereçamento Modbus

### Tabela de registradores

```
Endereço Modbus   Tipo                    Acesso
0xxxx (00001)  →  Coil                   Leitura/Escrita (1 bit)
1xxxx (10001)  →  Discrete Input         Somente Leitura (1 bit)
3xxxx (30001)  →  Input Register         Somente Leitura (16 bits)
4xxxx (40001)  →  Holding Register       Leitura/Escrita (16 bits)
```

### Valores REAL via Modbus

Valores REAL (float 32-bit) ocupam **2 registradores consecutivos** (32 bits total):

```
tag_address: "40001"  → registradores 40001 e 40002 (float big-endian)
tag_address: "40003"  → registradores 40003 e 40004
tag_address: "40005"  → registradores 40005 e 40006
```

> Configure o dispositivo Modbus para usar **float big-endian (ABCD)** ou **float little-endian (CDAB)** conforme o fabricante do equipamento.

---

## 9. Usando a Interface Web

Acesse: `http://IP-DO-SERVIDOR:8000`

### 9.1 Login

| Campo | Valor padrão |
|-------|-------------|
| Usuário | `admin` |
| Senha | `admin123` |

> **Troque a senha padrão** pelo menu Usuários após o primeiro acesso.

---

### 9.2 Dashboard

Exibe um resumo do sistema em tempo real:
- Status de cada dispositivo (CONECTADO / DESCONECTADO / ERRO)
- Total de tags, alarmes ativos e dispositivos online
- Gráficos rápidos das principais variáveis

---

### 9.3 Dispositivos

**Caminho:** Menu lateral → Dispositivos

Lista todos os dispositivos configurados com status, protocolo, IP e contagem de tags.

#### Adicionar dispositivo pela interface

1. Clique em **+ Adicionar Dispositivo**
2. Preencha os campos:
   - **Nome:** nome descritivo (ex: "CLP Linha 2")
   - **Protocolo:** S7, MODBUS, MQTT, OPC UA
   - **IP:** endereço IP do dispositivo
   - **Porta:** preenchida automaticamente conforme o protocolo
   - **Rack / Slot:** visíveis apenas para S7
3. Clique em **Adicionar**

> **Nota:** Dispositivos adicionados pela interface web são salvos no banco de dados e ficam ativos imediatamente, mas **não são gravados no `gateway_config.yaml`**. Para persistir após reinicialização, adicione também no YAML.

#### Ações disponíveis

| Botão | Função |
|-------|--------|
| Conectar | Força tentativa de reconexão |
| Desconectar | Desconecta o driver |
| Editar (lápis) | Altera nome, IP, porta, rack/slot |
| Excluir (lixeira) | Remove o dispositivo |

#### Status do dispositivo

| Status | Cor | Significado |
|--------|-----|-------------|
| CONNECTED | Verde | Comunicação OK |
| CONNECTING | Amarelo | Tentando conectar |
| DISCONNECTED | Cinza | Desconectado manualmente |
| ERROR | Vermelho | Falha de comunicação |

---

### 9.4 Tags

**Caminho:** Menu lateral → Tags  
**Filtragem rápida:** Menu lateral → Dispositivos → [Nome do dispositivo]

Exibe todas as tags com valor, qualidade e timestamp em tempo real.

#### Indicadores de qualidade

| Indicador | Significado |
|-----------|-------------|
| **GOOD** (verde) | Dado lido com sucesso |
| **BAD** (vermelho) | Falha na leitura (dispositivo desconectado ou erro) |
| **UNCERTAIN** (amarelo) | Dado possivelmente desatualizado |

#### Adicionar tag pela interface

1. Clique em **+ Adicionar Tag**
2. Selecione o dispositivo — os campos mudam conforme o protocolo:

**Para S7:**
| Campo | Descrição |
|-------|-----------|
| DB Number | Número do Data Block (ex: 1 para DB1) |
| Byte Offset | Posição em bytes no DB |
| Bit Offset | Posição do bit (apenas para BOOL) |
| Tipo de Dado | BOOL, INT, DINT, REAL, etc. |

**Para Modbus:**
| Campo | Descrição |
|-------|-----------|
| Endereço | Endereço Modbus com prefixo (ex: 40001, 30005) |

**Para MQTT:**
| Campo | Descrição |
|-------|-----------|
| Tópico | Tópico MQTT (ex: sensor/temp/1) |

3. Configure também: unidade, descrição, taxa de scan, alarmes
4. Clique em **Adicionar Tag**

#### Escrever valor em uma tag

> Requer perfil **Operador** ou **Administrador**

1. Clique no botão **Write** na linha da tag
2. Digite o novo valor no campo
3. Pressione Enter ou clique em **Escrever**

> Tags marcadas como `read_only: true` não exibem o botão Write.

---

### 9.5 Gráficos em Tempo Real

**Caminho:** Menu lateral → Gráficos em Tempo Real

Exibe séries temporais das variáveis com atualização automática via WebSocket. Selecione as tags desejadas no painel e ajuste o intervalo de visualização.

---

### 9.6 Alarmes & Logs

**Caminho:** Menu lateral → Alarmes & Logs

Lista todos os alarmes do sistema com:
- Tag que gerou o alarme
- Valor que disparou / Limite configurado
- Severidade (WARNING / CRITICAL)
- Estado: ACTIVE / ACKNOWLEDGED / CLEARED
- Data/hora

#### Ações de alarme

| Ação | Permissão | Descrição |
|------|-----------|-----------|
| Reconhecer | Operador+ | Muda estado para ACKNOWLEDGED |
| Ver histórico | Viewer | Lista alarmes passados |

---

### 9.7 Relatórios PDF

**Caminho:** Menu lateral → Relatórios → Gerar PDF

#### Como gerar um relatório

1. Informe o **título** do relatório
2. Selecione o **período** (data de início e fim)
3. Selecione as **tags** desejadas (deixe sem seleção para incluir todas)
4. Clique em **Gerar Relatório PDF**
5. Após geração, clique em **Baixar** para fazer o download

Os relatórios ficam salvos no servidor e listados na coluna direita. É possível:
- **Baixar** relatórios anteriores
- **Excluir** relatórios do servidor

> Os arquivos PDF são salvos em `backend/reports/` no servidor.

---

### 9.8 Gerenciamento de Usuários

**Caminho:** Menu lateral → Usuários  
**Permissão:** Somente Administrador

| Campo | Descrição |
|-------|-----------|
| Usuário | Nome de login (único) |
| E-mail | E-mail de cadastro |
| Perfil | ADMIN / OPERATOR / VIEWER |
| Ativo | Ativar/desativar sem excluir |

---

## 10. Perfis de Acesso

| Ação | Viewer | Operator | Admin |
|------|:------:|:--------:|:-----:|
| Ver dashboard, tags, gráficos | ✓ | ✓ | ✓ |
| Ver alarmes e histórico | ✓ | ✓ | ✓ |
| Baixar relatórios | ✓ | ✓ | ✓ |
| Reconhecer alarmes | — | ✓ | ✓ |
| Escrever valor em tag | — | ✓ | ✓ |
| Gerar relatórios PDF | — | ✓ | ✓ |
| Adicionar / editar tags | — | ✓ | ✓ |
| Adicionar / editar dispositivos | — | — | ✓ |
| Excluir dispositivos e tags | — | — | ✓ |
| Gerenciar usuários | — | — | ✓ |

---

## 11. Deploy com Docker

Para produção, use o `docker-compose.yml` incluído no projeto:

```bash
# Na raiz do projeto:
cp backend/.env.example backend/.env
# Edite o .env com as configurações de produção

docker compose up -d
```

Serviços iniciados:

| Serviço | Porta | Descrição |
|---------|-------|-----------|
| `gateway_mysql` | 3306 | Banco de dados MySQL |
| `gateway_backend` | 8000 | API + Interface web |

> Para usar MySQL via Docker, ajuste no `.env`:
> ```ini
> DB_PROVIDER=mysql
> DB_HOST=mysql
> DB_PORT=3306
> ```

---

## 12. API REST — Referência Rápida

Documentação interativa: **http://localhost:8000/docs** (Swagger UI)

### Autenticação

```http
POST /api/v1/auth/login
Content-Type: application/x-www-form-urlencoded

username=admin&password=admin123
```

Resposta:
```json
{
  "access_token": "eyJ...",
  "token_type": "bearer",
  "user": { "username": "admin", "role": "ADMIN" }
}
```

Todas as demais requisições precisam do header:
```
Authorization: Bearer <access_token>
```

### Endpoints principais

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/api/v1/devices` | Lista dispositivos |
| POST | `/api/v1/devices` | Adiciona dispositivo |
| PUT | `/api/v1/devices/{id}` | Edita dispositivo |
| DELETE | `/api/v1/devices/{id}` | Remove dispositivo |
| POST | `/api/v1/devices/{id}/connect` | Conecta dispositivo |
| POST | `/api/v1/devices/{id}/disconnect` | Desconecta |
| GET | `/api/v1/tags` | Lista tags (filtro: `?device_id=ID`) |
| POST | `/api/v1/tags` | Adiciona tag |
| PUT | `/api/v1/tags/{id}` | Edita tag |
| DELETE | `/api/v1/tags/{id}` | Remove tag |
| POST | `/api/v1/tags/{id}/write` | Escreve valor |
| GET | `/api/v1/tags/{id}/history` | Histórico da tag |
| GET | `/api/v1/alarms` | Lista alarmes |
| POST | `/api/v1/reports/generate` | Gera relatório PDF |
| GET | `/api/v1/reports/{id}/download` | Baixa relatório |
| GET | `/health` | Status do sistema |

### WebSocket (tempo real)

```
ws://localhost:8000/ws?token=<access_token>
```

Mensagens recebidas:

```json
// Snapshot inicial de todas as tags:
{ "type": "snapshot", "data": [ { "id": "clp_1.pressao", "value": 6.2, ... } ] }

// Atualização de valores:
{ "type": "tag_update", "data": [ { "id": "clp_1.pressao", "value": 6.5, "quality": "GOOD" } ] }

// Alarme:
{ "type": "alarm", "data": { "tag_ref": "clp_1.pressao", "severity": "WARNING", ... } }

// Status de dispositivo:
{ "type": "device_status", "data": { "device_id": "clp_1", "status": "CONNECTED" } }
```

---

## 13. Solução de Problemas

### Dispositivo com status ERROR

1. Verifique a conectividade de rede: `ping IP-DO-CLP`
2. Confirme que a porta está aberta: `telnet IP-DO-CLP 102`
3. Verifique Rack e Slot no `gateway_config.yaml`
4. Para S7-1500: verifique se o acesso PUT/GET está habilitado no TIA Portal
5. Consulte os logs: `backend/logs/gateway.log`

### Tags com qualidade BAD

- O dispositivo pai está desconectado (verifique o status na página Dispositivos)
- O Data Block não existe no CLP ou está protegido
- O endereço/offset está fora dos limites do DB

### Erro ao adicionar tag pela interface

Verifique a mensagem exibida no modal — os erros comuns são:
- `"Dispositivo não encontrado"` — ID do dispositivo inválido
- `"Dispositivo sem ID no banco de dados"` — Reinicie o backend para sincronizar o YAML com o banco
- `"Nome da tag é obrigatório"` — Campo tag_name em branco

### Não consigo fazer login

- Usuário padrão: `admin` / senha: `admin123`
- Se o banco foi resetado, o usuário admin é recriado automaticamente
- Verifique se o backend está rodando: acesse `http://localhost:8000/health`

### Frontend não carrega (tela em branco)

1. Verifique se o frontend foi compilado: `cd frontend && npm run build`
2. Verifique se `backend/static/index.html` existe
3. Acesse `http://localhost:8000/health` para confirmar que o backend responde

### Tags adicionadas via interface somem após reiniciar

Tags adicionadas pela interface web são salvas no banco de dados mas **não são gravadas no `gateway_config.yaml`**. Para persistir definitivamente, adicione a tag manualmente no YAML e reinicie o serviço.

---

*Manual gerado para PLC Gateway v1.0.0 — João Paulo Diniz — jpdiniz5@gmail.com*
