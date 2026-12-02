import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { reais } from '../lib/pix'

// EQUIPE: as turmas (Tardezinha de Grupo) num lugar só. Dois jeitos (09/11/2026):
// - familia_paga: cada família paga a sua pelo Pix da página da turma;
// - turma_mae_paga: a mãe paga todos; convidado só confirma presença; a mãe acompanha em /lista/<token_mae>
//   e só recebe mensagem quando a Ana manda (botão "Mensagem pra mãe"). Nenhum robô fala com a mãe.
// Abre com a mesma chave do painel: /turmas?k=CHAVE (validada no banco em tz_painel_ok).

const BASE = 'https://tardezinha.showdebolars.com.br'

interface Insc { id: string; crianca: string; responsavel: string; whatsapp: string; status: string; total_centavos: number; notas: string; restricao: string | null }
interface TurmaT {
  id: string; token: string; token_mae: string; modelo: string; mensagem_mae: string | null; aniversariante_nome: string; organizadora_nome: string; organizadora_whatsapp: string
  evento_data: string; horario: string | null; lista_fecha_em: string; piso_criancas: number; status: string
  aviso_responsavel: boolean; preco_entrada_centavos: number; inscricoes: Insc[]
}
const br = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
interface PedidoT {
  id: string; turma_nome: string; organizadora_nome: string; organizadora_whatsapp: string; evento_data: string
  qtd_criancas: number | null; modelo: string; quer_lanche: boolean; lanche_total_centavos: number; obs: string | null
  horario: string | null; itens: { nome: string; qtd: number; preco_centavos: number }[]
}
const hoje = () => new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10)

export function Turmas() {
  // 13/11/2026: Turmas e links = ADM (chave ?key=). Com a chave da equipe do dia o banco recusa.
  const qs = new URLSearchParams(window.location.search)
  const k = qs.get('key') || qs.get('k') || ''
  const [turmas, setTurmas] = useState<TurmaT[] | null>(null)
  const [negado, setNegado] = useState(false)
  const [copiado, setCopiado] = useState('')
  const [nova, setNova] = useState({ aniv: '', org: '', whats: '', data: '', horario: '', piso: 12, modelo: 'turma_mae_paga' })
  const [aberta, setAberta] = useState('')
  const [msg, setMsg] = useState('')
  const [pedidos, setPedidos] = useState<PedidoT[]>([])
  const [horaPedido, setHoraPedido] = useState<Record<string, string>>({})
  const [msgPedido, setMsgPedido] = useState('')
  const [verAntigas, setVerAntigas] = useState(false)

  useEffect(() => { document.title = 'Turmas — Tardezinha (equipe)' }, [])
  const carregar = useCallback(async () => {
    const { data } = await supabase.rpc('tz_turmas_lista', { p_key: k })
    const r = data as { ok: boolean; turmas: TurmaT[] }
    if (!r?.ok) { setNegado(true); return }
    setTurmas(r.turmas)
    const { data: pd } = await supabase.rpc('tz_pedidos_turma_lista', { p_key: k })
    setPedidos(((pd as { ok: boolean; pedidos: PedidoT[] })?.pedidos) ?? [])
  }, [k])
  // 01/12: escolheu a data da turma nova → o horário vem da 1ª turma do dia (ou da edição)
  useEffect(() => {
    if (!nova.data) return
    supabase.rpc('tz_pedido_turma_dia', { p_dia: nova.data }).then(({ data }) => {
      const h = (data as { horario: string | null })?.horario
      if (h) setNova(n => (n.horario ? n : { ...n, horario: h }))
    })
  }, [nova.data])
  async function decidir(p: PedidoT, aprovar: boolean) {
    if (!aprovar && !confirm(`Recusar o pedido de ${p.turma_nome}?`)) return
    setMsgPedido('')
    const { data } = await supabase.rpc('tz_pedido_turma_decidir', { p_key: k, p_id: p.id, p_aprovar: aprovar, p_horario: horaPedido[p.id] || null })
    const r = data as { ok: boolean; motivo?: string; token?: string }
    if (!r?.ok) { setMsgPedido(r?.motivo || 'Não deu.'); return }
    setMsgPedido(aprovar ? `Turma criada! O link está na lista abaixo, é só mandar pra ${p.organizadora_nome.split(' ')[0]}.` : 'Pedido recusado.')
    carregar()
  }
  useEffect(() => { carregar() }, [carregar])

  async function copiar(t: TurmaT, qual: 'turma' | 'mae' | 'msg' = 'turma') {
    const txt = qual === 'mae' ? `${BASE}/lista/${t.token_mae}` : qual === 'msg' ? (t.mensagem_mae ?? '') : `${BASE}/turma/${t.token}`
    try { await navigator.clipboard.writeText(txt) } catch { /* segue */ }
    setCopiado(t.id + qual); setTimeout(() => setCopiado(''), 1600)
  }
  async function maePagou(t: TurmaT) {
    if (!confirm(`A mãe de ${t.aniversariante_nome} pagou? Todas as crianças da lista ficam PAGO na porta.`)) return
    await supabase.rpc('tz_turma_mae_pagou', { p_key: k, p_grupo: t.id })
    carregar()
  }
  async function marcar(id: string, status: string) {
    if (status === 'cancelado' && !confirm('Cancelar esta inscrição?')) return
    await supabase.rpc('tz_turma_marcar', { p_key: k, p_reserva_id: id, p_status: status })
    carregar()
  }
  async function criar(e: FormEvent) {
    e.preventDefault(); setMsg('')
    const { data } = await supabase.rpc('tz_turma_criar', {
      p_key: k, p_aniversariante: nova.aniv, p_organizadora: nova.org, p_whatsapp: nova.whats,
      p_evento_data: nova.data, p_horario: nova.horario, p_piso: nova.piso, p_modelo: nova.modelo,
    })
    const r = data as { ok: boolean; motivo?: string }
    if (!r?.ok) { setMsg(r?.motivo || 'Não deu pra criar.'); return }
    setNova({ aniv: '', org: '', whats: '', data: '', horario: '', piso: 12, modelo: 'turma_mae_paga' })
    setMsg('Turma criada. O link está na lista abaixo.')
    carregar()
  }

  if (negado) return <div className="min-h-screen grid place-items-center bg-gray-50 p-6 text-center text-gray-600">🔒 Turmas e links é só da administração. Abre pela Página da Tardezinha com o link de ADM (Central de Links do CRM).</div>
  if (!turmas) return <div className="min-h-screen grid place-items-center bg-gray-50 text-gray-500">Carregando…</div>

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-6">
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-widest text-gray-400">Tardezinha · equipe 🔒</p>
        <h1 className="text-3xl font-extrabold text-gray-800">Turmas</h1>
        <p className="mt-1 text-sm text-gray-500"><b>A mãe paga:</b> o convidado só confirma presença (sem Pix). A mãe acompanha pelo link dela e só recebe mensagem quando tu mandares. <b>Cada família paga:</b> o comprovante no 1165 marca <b>pago</b> sozinho em até 1 hora. Nos dois, 7 dias antes e no dia que a lista fecha, entra um lembrete na pauta da Ana.</p>

        <div className="mt-4 flex flex-wrap gap-2">
          <button onClick={async () => { try { await navigator.clipboard.writeText(`${BASE}/pedir-turma`) } catch { /* segue */ } setCopiado('pedir'); setTimeout(() => setCopiado(''), 1600) }}
            className="rounded-xl bg-green-600 px-4 py-2 text-sm font-bold text-white">{copiado === 'pedir' ? 'Copiado ✓' : '📋 Copiar link pra mãe pedir turma'}</button>
          <a href="#criar" className="rounded-xl border-2 border-purple-700 px-4 py-2 text-sm font-bold text-purple-700">➕ Criar turma eu mesma</a>
        </div>
        <p className="mt-1 text-xs text-gray-500">A mãe preenche tudo (data, quantas crianças, quem paga, lanche). O pedido cai na pauta da Ana e aparece aqui pra aprovar.</p>

        {msgPedido && <p className="mt-4 rounded-lg bg-purple-50 p-3 text-sm font-semibold text-purple-800">{msgPedido}</p>}
        {pedidos.length > 0 && (
          <section className="mt-5 rounded-2xl border-2 border-amber-300 bg-amber-50 p-5">
            <h2 className="text-lg font-extrabold text-amber-900">📥 Pedidos esperando ({pedidos.length})</h2>
            {pedidos.map(p => (
              <div key={p.id} className="mt-3 rounded-xl bg-white p-4 border border-amber-200">
                <p className="text-lg font-extrabold text-gray-800">{p.turma_nome}</p>
                <p className="text-sm text-gray-600">{br(p.evento_data)} · {p.horario ?? 'dia sem horário'} · {p.organizadora_nome} ({p.organizadora_whatsapp})</p>
                <p className="text-sm text-gray-600">{p.qtd_criancas ?? '?'} crianças · {p.modelo === 'turma_mae_paga' ? 'a mãe paga todas' : 'cada família paga a sua'}</p>
                <p className="text-sm text-gray-600">{p.quer_lanche ? `🍔 ${p.itens.map(i => `${i.qtd} ${i.nome}`).join(' + ')} = ${reais(p.lanche_total_centavos)}` : '🍔 sem lanche'}</p>
                {p.obs && <p className="text-sm text-gray-600">📝 {p.obs}</p>}
                {!p.horario && <input value={horaPedido[p.id] || ''} onChange={e => setHoraPedido(h => ({ ...h, [p.id]: e.target.value }))}
                  className="mt-2 w-full rounded-lg border-2 border-gray-200 p-2 text-sm" placeholder="Horário (ex.: 17h45 às 21h45)" />}
                <div className="mt-3 flex gap-2">
                  <button onClick={() => decidir(p, true)} className="rounded-lg bg-green-600 px-4 py-2 text-sm font-bold text-white">✓ Aprovar e criar a turma</button>
                  <button onClick={() => decidir(p, false)} className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-bold text-gray-600">Recusar</button>
                </div>
              </div>
            ))}
          </section>
        )}

        {turmas.length === 0 && <p className="mt-6 rounded-xl bg-white p-4 text-gray-500">Nenhuma turma ainda.</p>}
        {turmas.some(t => t.evento_data < hoje()) && (
          <button onClick={() => setVerAntigas(v => !v)} className="mt-4 text-sm font-bold text-gray-500 underline">
            {verAntigas ? 'Esconder turmas que já passaram' : `Ver turmas que já passaram (${turmas.filter(t => t.evento_data < hoje()).length})`}
          </button>
        )}

        {turmas.filter(t => verAntigas || t.evento_data >= hoje()).map(t => {
          const pagas = t.inscricoes.filter(i => i.status === 'pago')
          const falta = Math.max(t.piso_criancas - pagas.length, 0)
          const mae = t.modelo === 'turma_mae_paga'
          const nConf = t.inscricoes.length
          const cobra = Math.max(nConf, t.piso_criancas)
          const zap = (t.organizadora_whatsapp || '').replace(/\D/g, '')
          return mae ? (
            <section key={t.id} className="mt-5 rounded-2xl bg-white p-5 shadow-sm border border-gray-200">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="rounded-full bg-purple-100 px-2.5 py-0.5 text-xs font-bold text-purple-800">a mãe paga</span>
                  <h2 className="mt-1 text-xl font-extrabold text-gray-800">Turma de {t.aniversariante_nome}</h2>
                  <p className="text-sm text-gray-600">{br(t.evento_data)}{t.horario ? ` · ${t.horario}` : ''} · mãe {t.organizadora_nome} ({t.organizadora_whatsapp})</p>
                  <p className="text-sm text-gray-600">Lista fecha <b>{br(t.lista_fecha_em)}</b></p>
                </div>
                <div className="flex flex-col gap-2">
                  <button onClick={() => copiar(t, 'turma')} className="rounded-xl bg-purple-700 px-4 py-2 text-sm font-bold text-white">{copiado === t.id + 'turma' ? 'Copiado ✓' : 'Copiar link dos convidados'}</button>
                  <button onClick={() => copiar(t, 'mae')} className="rounded-xl border-2 border-purple-700 px-4 py-2 text-sm font-bold text-purple-700">{copiado === t.id + 'mae' ? 'Copiado ✓' : 'Copiar link da mãe (acompanhar)'}</button>
                </div>
              </div>
              <p className={`mt-3 rounded-lg px-3 py-2 text-sm font-bold ${nConf >= t.piso_criancas ? 'bg-green-50 text-green-800' : 'bg-amber-50 text-amber-900'}`}>
                {nConf} confirmada(s) · mínimo {t.piso_criancas} · a mãe paga {reais(cobra * t.preco_entrada_centavos)}{pagas.length > 0 ? ` · ${pagas.length} já marcadas PAGO` : ''}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button onClick={() => setAberta(aberta === t.id ? '' : t.id)} className="rounded-lg bg-green-600 px-3 py-2 text-sm font-bold text-white">💬 Mensagem pra mãe</button>
                {nConf > pagas.length && <button onClick={() => maePagou(t)} className="rounded-lg border border-green-600 px-3 py-2 text-sm font-bold text-green-700">✓ A mãe pagou</button>}
              </div>
              {aberta === t.id && t.mensagem_mae && (
                <div className="mt-3 rounded-xl border border-green-200 bg-green-50 p-3">
                  <p className="text-xs font-bold text-green-800">Só sai se tu mandar. Confere e escolhe:</p>
                  <pre className="mt-2 whitespace-pre-wrap font-sans text-sm text-gray-800">{t.mensagem_mae}</pre>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <a href={`https://wa.me/${zap}?text=${encodeURIComponent(t.mensagem_mae)}`} target="_blank" rel="noreferrer" className="rounded-lg bg-green-600 px-3 py-2 text-sm font-bold text-white">Abrir no WhatsApp</a>
                    <button onClick={() => copiar(t, 'msg')} className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-bold text-gray-700">{copiado === t.id + 'msg' ? 'Copiado ✓' : 'Copiar texto'}</button>
                  </div>
                </div>
              )}
              <ul className="mt-3 divide-y divide-gray-100">
                {t.inscricoes.map(i => (
                  <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                    <div>
                      <span className="font-semibold text-gray-800">{i.crianca}</span>
                      <span className="text-gray-500"> · {i.responsavel} · {i.whatsapp}</span>
                      {i.restricao && <span className="ml-1 rounded bg-rose-100 px-1.5 text-rose-800">restrição: {i.restricao}</span>}
                    </div>
                    <div className="flex items-center gap-2">
                      {i.status === 'pago' && <span className="rounded-full bg-green-100 px-2.5 py-1 font-bold text-green-800">pago</span>}
                      <button onClick={() => marcar(i.id, 'cancelado')} className="text-xs text-gray-400 underline">tirar da lista</button>
                    </div>
                  </li>
                ))}
                {nConf === 0 && <li className="py-2 text-sm text-gray-500">Ninguém confirmou ainda.</li>}
              </ul>
            </section>
          ) : (
            <section key={t.id} className="mt-5 rounded-2xl bg-white p-5 shadow-sm border border-gray-200">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-extrabold text-gray-800">Turma de {t.aniversariante_nome}</h2>
                  <p className="text-sm text-gray-600">{br(t.evento_data)}{t.horario ? ` · ${t.horario}` : ''} · responsável {t.organizadora_nome} ({t.organizadora_whatsapp})</p>
                  <p className="text-sm text-gray-600">Lista fecha <b>{br(t.lista_fecha_em)}</b> · aviso pra responsável: {t.aviso_responsavel ? 'ligado' : 'desligado'}</p>
                </div>
                <button onClick={() => copiar(t)} className="rounded-xl bg-purple-700 px-4 py-2 text-sm font-bold text-white">{copiado === t.id ? 'Copiado ✓' : 'Copiar link da turma'}</button>
              </div>
              <p className={`mt-3 rounded-lg px-3 py-2 text-sm font-bold ${falta === 0 ? 'bg-green-50 text-green-800' : 'bg-amber-50 text-amber-900'}`}>
                {pagas.length} de {t.piso_criancas} pagas{falta > 0 ? ` · faltam ${falta} (${reais(falta * t.preco_entrada_centavos)} se a responsável completar)` : ' · fechou!'}
              </p>
              <ul className="mt-3 divide-y divide-gray-100">
                {t.inscricoes.map(i => (
                  <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                    <div>
                      <span className="font-semibold text-gray-800">{i.crianca}</span>
                      <span className="text-gray-500"> · {i.responsavel} · {i.whatsapp} · {reais(i.total_centavos)}</span>
                      {i.restricao && <span className="ml-1 rounded bg-rose-100 px-1.5 text-rose-800">restrição: {i.restricao}</span>}
                      {i.notas?.includes('⚠️') && <div className="text-amber-700">⚠️ comprovante não bateu com o valor: conferir</div>}
                    </div>
                    <div className="flex items-center gap-2">
                      {i.status === 'pago'
                        ? <span className="rounded-full bg-green-100 px-2.5 py-1 font-bold text-green-800">pago</span>
                        : <>
                            <span className="rounded-full bg-amber-100 px-2.5 py-1 font-bold text-amber-800">falta pagar</span>
                            <button onClick={() => marcar(i.id, 'pago')} className="rounded-lg border border-green-600 px-2 py-1 text-green-700">marcar pago</button>
                          </>}
                      <button onClick={() => marcar(i.id, 'cancelado')} className="text-xs text-gray-400 underline">cancelar</button>
                    </div>
                  </li>
                ))}
                {t.inscricoes.length === 0 && <li className="py-2 text-sm text-gray-500">Ninguém se inscreveu ainda.</li>}
              </ul>
            </section>
          )
        })}

        <form id="criar" onSubmit={criar} className="mt-8 rounded-2xl bg-white p-5 shadow-sm border border-gray-200 space-y-3">
          <h2 className="text-lg font-extrabold text-gray-800">Criar turma nova</h2>
          <p className="text-xs text-gray-500">Só depois que a data estiver confirmada na agenda e o sinal de R$ 200 pago.</p>
          <div className="grid grid-cols-2 gap-2">
            {[['turma_mae_paga', 'A mãe paga todos', 'convidado só confirma'], ['familia_paga', 'Cada família paga', 'com Pix na página']].map(([v, t1, t2]) => (
              <button type="button" key={v} onClick={() => setNova({ ...nova, modelo: v })}
                className={`rounded-xl border-2 p-3 text-left ${nova.modelo === v ? 'border-purple-700 bg-purple-50' : 'border-gray-200'}`}>
                <span className="block font-bold text-gray-800">{t1}</span><span className="text-xs text-gray-500">{t2}</span>
              </button>
            ))}
          </div>
          {msg && <p className="rounded-lg bg-purple-50 p-2 text-sm font-semibold text-purple-800">{msg}</p>}
          <input required value={nova.aniv} onChange={e => setNova({ ...nova, aniv: e.target.value })} className="w-full rounded-lg border-2 border-gray-200 p-3" placeholder="Quem faz aniversário" />
          <input required value={nova.org} onChange={e => setNova({ ...nova, org: e.target.value })} className="w-full rounded-lg border-2 border-gray-200 p-3" placeholder="Nome da responsável" />
          <input required value={nova.whats} onChange={e => setNova({ ...nova, whats: e.target.value })} className="w-full rounded-lg border-2 border-gray-200 p-3" placeholder="WhatsApp da responsável com DDD" />
          <div className="grid grid-cols-2 gap-3">
            <input required type="date" value={nova.data} onChange={e => setNova({ ...nova, data: e.target.value })} className="rounded-lg border-2 border-gray-200 p-3" />
            <input value={nova.horario} onChange={e => setNova({ ...nova, horario: e.target.value })} className="rounded-lg border-2 border-gray-200 p-3" placeholder="Horário (vem sozinho se o dia já tem turma)" />
          </div>
          <button className="w-full rounded-xl bg-purple-700 py-3 font-bold text-white">Criar turma e gerar o link</button>
        </form>
      </div>
    </div>
  )
}
