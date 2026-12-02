import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Logo } from '../components/Logo'
import { supabase } from '../lib/supabase'
import { fetchCardapio, type CardapioItem } from '../lib/tzApi'
import { WHATSAPP_NUMBER } from '../lib/contact'
import { reais } from '../lib/pix'

// PEDIR TURMA (01/12/2026, pedido da Maninha): a mãe/responsável preenche tudo sozinha
// (nome, turma, data, quantas crianças, quem paga, lanche do cardápio). Se o dia já tem turma,
// o horário segue a 1ª turma do dia. O pedido cai na pauta da Ana; ela aprova em /turmas e a turma nasce.
// Link: /pedir-turma  (ou /pedir-turma?d=2026-12-16 pra já vir com a data)

const ENTRADA = 4500

const dataBR = (iso: string) => {
  const d = new Date(iso + 'T12:00:00')
  const dia = d.toLocaleDateString('pt-BR', { weekday: 'long' })
  return `${dia.charAt(0).toUpperCase()}${dia.slice(1)}, ${iso.slice(8, 10)}/${iso.slice(5, 7)}`
}

export function PedirTurma() {
  const qs = new URLSearchParams(window.location.search)
  const [turma, setTurma] = useState('')
  const [nome, setNome] = useState('')
  const [whats, setWhats] = useState('')
  const [dia, setDia] = useState(qs.get('d') || '')
  const [qtdCriancas, setQtdCriancas] = useState(15)
  const [modelo, setModelo] = useState<'familia_paga' | 'turma_mae_paga'>('familia_paga')
  const [lanche, setLanche] = useState<boolean | null>(null)
  const [obs, setObs] = useState('')
  const [cardapio, setCardapio] = useState<CardapioItem[]>([])
  const [qtd, setQtd] = useState<Record<string, number>>({})
  const [infoDia, setInfoDia] = useState<{ horario: string | null; minimo: string } | null>(null)
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [feito, setFeito] = useState(false)

  useEffect(() => { document.title = 'Pedir uma turma — Tardezinha Show de Bola' }, [])
  useEffect(() => { fetchCardapio().then(c => setCardapio(c.filter(i => (i.preco_centavos ?? 0) > 0))) }, [])
  useEffect(() => {
    if (!dia) { setInfoDia(null); return }
    supabase.rpc('tz_pedido_turma_dia', { p_dia: dia }).then(({ data }) => setInfoDia(data as { horario: string | null; minimo: string }))
  }, [dia])

  const totalLanche = useMemo(
    () => cardapio.reduce((s, i) => s + (qtd[i.id] || 0) * (i.preco_centavos ?? 0), 0), [cardapio, qtd])
  const totalEntradas = qtdCriancas * ENTRADA
  const cedoDemais = Boolean(infoDia && dia && dia < infoDia.minimo)

  // atalho: "1 por criança" no Kit Festa
  function umPorCrianca(id: string) { setQtd(q => ({ ...q, [id]: qtdCriancas })) }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (!turma.trim() || !nome.trim()) { setErro('Preenche o teu nome e o nome da turma.'); return }
    if (whats.replace(/\D/g, '').length < 10) { setErro('Confere o WhatsApp com DDD.'); return }
    if (!dia) { setErro('Escolhe a data da festa.'); return }
    if (cedoDemais) { setErro('A data precisa ser daqui a 4 dias ou mais.'); return }
    if (lanche === null) { setErro('Conta pra gente se vai ter lanche.'); return }
    setErro(''); setEnviando(true)
    const itens = Object.entries(qtd).filter(([, q]) => q > 0).map(([id, q]) => ({ id, qtd: q }))
    const { data, error } = await supabase.rpc('tz_pedido_turma_enviar', {
      p_turma: turma, p_nome: nome, p_whatsapp: whats, p_dia: dia, p_qtd: qtdCriancas,
      p_modelo: modelo, p_lanche: lanche, p_itens: lanche ? itens : [], p_obs: obs || null,
    })
    setEnviando(false)
    const r = data as { ok: boolean; motivo?: string }
    if (error || !r?.ok) { setErro(r?.motivo || 'Não deu pra enviar. Tenta de novo ou chama no WhatsApp.'); return }
    setFeito(true); window.scrollTo({ top: 0 })
  }

  const cabecalho = (
    <div className="bg-sdb-purple px-4 pt-6 pb-6 text-center text-white">
      <Logo size={90} className="mb-2" />
      <p className="text-xs font-bold uppercase tracking-widest text-sdb-yellow-soft">Tardezinha · Show de Bola</p>
      <h1 className="mt-1 text-2xl font-extrabold leading-tight sm:text-3xl">🎈 Festa da turma na Tardezinha</h1>
      <p className="mt-2 text-base text-white/85">4 horas de brinquedos com a nossa equipe brincando junto</p>
      <p className="mt-1 text-sm text-white/70">Av. G, 101 · Atlântida, Xangri-lá</p>
    </div>
  )

  if (feito) return (
    <div className="min-h-screen bg-gray-50">
      {cabecalho}
      <div className="mx-auto max-w-md px-4 py-6">
        <div className="rounded-2xl bg-white p-6 shadow-sm border border-gray-200 text-center">
          <p className="text-5xl">🎉</p>
          <p className="mt-2 text-2xl font-extrabold text-sdb-purple">Pedido recebido!</p>
          <p className="mt-2 text-gray-700">A nossa equipe confere a agenda e te chama no WhatsApp com o <b>link da turma</b> pra mandar pras famílias.</p>
          <p className="mt-3 text-sm text-gray-500">{dataBR(dia)}{infoDia?.horario ? ` · ${infoDia.horario}` : ''}</p>
        </div>
      </div>
    </div>
  )

  const Card = ({ children }: { children: React.ReactNode }) =>
    <div className="rounded-2xl bg-white p-5 shadow-sm border border-gray-200 space-y-3">{children}</div>
  const opc = (ativo: boolean) =>
    `w-full rounded-xl border-2 p-3 text-left ${ativo ? 'border-sdb-purple bg-purple-50' : 'border-gray-200 bg-white'}`

  return (
    <div className="min-h-screen bg-gray-50">
      {cabecalho}
      <form onSubmit={enviar} className="mx-auto max-w-md px-4 py-6 space-y-4">
        <div className="rounded-2xl bg-white p-5 shadow-sm border border-gray-200 text-gray-700">
          <p className="text-lg font-extrabold text-sdb-purple">Monta aqui a festa da turma 💜</p>
          <p className="mt-1">Preenche em 2 minutos. A gente confere a data e te manda o link pra convidar as famílias.</p>
        </div>

        {erro && <div className="rounded-xl bg-red-50 border border-red-300 p-3 text-sm font-semibold text-red-700">⚠️ {erro}</div>}

        {Card({ children: <>
          <p className="text-sm font-bold uppercase tracking-wide text-sdb-purple">1 · Quem organiza</p>
          <label className="block"><span className="text-sm font-bold text-gray-700">Nome da turma ou da festa</span>
            <input value={turma} onChange={e => setTurma(e.target.value)} className="mt-1 w-full rounded-lg border-2 border-gray-200 p-3" placeholder="Ex.: Turma do 2º ano B · Escola X" /></label>
          <label className="block"><span className="text-sm font-bold text-gray-700">Teu nome</span>
            <input value={nome} onChange={e => setNome(e.target.value)} className="mt-1 w-full rounded-lg border-2 border-gray-200 p-3" /></label>
          <label className="block"><span className="text-sm font-bold text-gray-700">Teu WhatsApp com DDD</span>
            <input value={whats} onChange={e => setWhats(e.target.value)} inputMode="tel" className="mt-1 w-full rounded-lg border-2 border-gray-200 p-3" placeholder="(51) 99999-9999" /></label>
        </> })}

        {Card({ children: <>
          <p className="text-sm font-bold uppercase tracking-wide text-sdb-purple">2 · Quando e quantas crianças</p>
          <label className="block"><span className="text-sm font-bold text-gray-700">Data da festa</span>
            <input type="date" value={dia} min={infoDia?.minimo} onChange={e => setDia(e.target.value)} className="mt-1 w-full rounded-lg border-2 border-gray-200 p-3" /></label>
          {dia && infoDia && !cedoDemais && (
            <p className="rounded-lg bg-purple-50 p-3 text-sm text-gray-700">
              {infoDia.horario
                ? <>🕓 Nesse dia a festa é <b>{infoDia.horario}</b>. Se precisar de outro horário, <a className="font-bold text-sdb-purple underline" href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent('Oi! Quero fazer a festa da turma na Tardezinha e queria ver outro horário.')}`}>fala com a equipe no WhatsApp</a>.</>
                : <>🕓 O horário a gente combina contigo no WhatsApp.</>}
            </p>
          )}
          {cedoDemais && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Precisamos de pelo menos 4 dias pra preparar. Escolhe outra data ou chama no WhatsApp.</p>}
          <label className="block"><span className="text-sm font-bold text-gray-700">Quantas crianças, mais ou menos?</span>
            <input type="number" min={1} max={200} value={qtdCriancas} onChange={e => setQtdCriancas(Math.max(1, Number(e.target.value) || 1))} className="mt-1 w-full rounded-lg border-2 border-gray-200 p-3" /></label>
          <p className="text-xs text-gray-500">A turma fecha com no mínimo 15 crianças.</p>
        </> })}

        {Card({ children: <>
          <p className="text-sm font-bold uppercase tracking-wide text-sdb-purple">3 · Quem paga a entrada ({reais(ENTRADA)} por criança)</p>
          <button type="button" className={opc(modelo === 'familia_paga')} onClick={() => setModelo('familia_paga')}>
            <p className="font-bold text-gray-800">Cada família paga a sua</p>
            <p className="text-sm text-gray-500">Cada uma se inscreve e paga o Pix pelo link da turma. Tu não precisas cobrar ninguém.</p>
          </button>
          <button type="button" className={opc(modelo === 'turma_mae_paga')} onClick={() => setModelo('turma_mae_paga')}>
            <p className="font-bold text-gray-800">Eu pago todas</p>
            <p className="text-sm text-gray-500">As famílias só confirmam presença. Estimativa: {qtdCriancas} × {reais(ENTRADA)} = <b>{reais(totalEntradas)}</b></p>
          </button>
        </> })}

        {Card({ children: <>
          <p className="text-sm font-bold uppercase tracking-wide text-sdb-purple">4 · Vai ter lanche da turma?</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className={opc(lanche === true)} onClick={() => setLanche(true)}><p className="text-center font-bold">Sim 🍔</p></button>
            <button type="button" className={opc(lanche === false)} onClick={() => setLanche(false)}><p className="text-center font-bold">Não</p></button>
          </div>
          {lanche === false && <p className="text-xs text-gray-500">Tudo bem! No dia tem bar e cozinha a tarde toda. Comida e bebida de fora não pode entrar.</p>}
          {lanche && (
            <div className="space-y-2">
              <p className="text-xs text-gray-500">Escolhe as quantidades. O lanche fica pronto pra turma no horário que vocês combinarem com a equipe.</p>
              {cardapio.map(i => (
                <div key={i.id} className="rounded-lg border-2 border-gray-200 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <div><p className="font-semibold text-gray-800">{i.nome} · {reais(i.preco_centavos ?? 0)}</p>
                      {i.descricao && <p className="text-xs text-gray-500">{i.descricao}</p>}</div>
                    <div className="flex items-center gap-2">
                      <button type="button" className="h-9 w-9 rounded-full border-2 border-sdb-purple text-sdb-purple font-bold"
                        onClick={() => setQtd(q => ({ ...q, [i.id]: Math.max(0, (q[i.id] || 0) - 1) }))}>−</button>
                      <span className="w-7 text-center font-bold">{qtd[i.id] || 0}</span>
                      <button type="button" className="h-9 w-9 rounded-full bg-sdb-purple text-white font-bold"
                        onClick={() => setQtd(q => ({ ...q, [i.id]: Math.min(200, (q[i.id] || 0) + 1) }))}>+</button>
                    </div>
                  </div>
                  {i.nome === 'Kit Festa' && (
                    <button type="button" onClick={() => umPorCrianca(i.id)} className="mt-2 text-sm font-bold text-sdb-purple underline">
                      1 kit por criança ({qtdCriancas})
                    </button>
                  )}
                </div>
              ))}
              <p className="text-right text-lg font-extrabold text-sdb-purple">Lanche: {reais(totalLanche)}</p>
              <p className="text-xs text-gray-500">O pagamento do lanche a equipe combina contigo no WhatsApp. Se algum item faltar no dia, trocamos por outro do mesmo valor.</p>
            </div>
          )}
        </> })}

        {Card({ children: <>
          <label className="block"><span className="text-sm font-bold text-gray-700">Algo mais que a gente precisa saber? (opcional)</span>
            <textarea value={obs} onChange={e => setObs(e.target.value)} rows={3} className="mt-1 w-full rounded-lg border-2 border-gray-200 p-3" placeholder="Bolo, tema, aniversariante, criança com restrição…" /></label>
        </> })}

        <div className="sticky bottom-0 -mx-4 bg-gray-50/95 px-4 pb-4 pt-2">
          <button disabled={enviando} className="w-full rounded-xl bg-sdb-purple py-4 text-lg font-extrabold text-white disabled:opacity-60">
            {enviando ? 'Enviando…' : 'Enviar pedido 🎉'}
          </button>
          <a className="mt-2 block text-center text-sm text-gray-500 underline" href={`https://wa.me/${WHATSAPP_NUMBER}`}>Prefiro falar no WhatsApp</a>
        </div>
      </form>
    </div>
  )
}
