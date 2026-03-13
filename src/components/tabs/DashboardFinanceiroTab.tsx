import React, { useState, useEffect } from 'react';
import { Fatura, Fornecedor, NotaCredito } from '../../types';

const API_BASE = 'http://localhost:3001/api';

const COLORS = {
  primary: '#667eea',
  secondary: '#764ba2',
  success: '#27ae60',
  warning: '#f39c12',
  danger: '#e74c3c',
  info: '#3498db',
  light: '#ecf0f1',
  dark: '#2c3e50',
};

interface DashboardData {
  totalFaturasPagar: number;
  totalPagoMes: number;
  totalNotasCredito: number;
  valorTotalPagar: number;
  topFornecedores: { nome: string; valor: number }[];
  faturasAVencerSemana: Fatura[];
  faturasPorMes: { mes: string; total: number; pago: number; pendente: number }[];
  distribuicaoEstado: { pago: number; pendente: number };
  faturasPrestesVencer: number;
  faturasVencidas: number;
  valorPrestesVencer: number;
  valorVencido: number;
  totalFaturas: number;
  mediaValorFatura: number;
  fornecedoresAtivos: number;
  taxaPagamento: number;
  valorTotalFaturado: number;
  ultimasFaturasPagas: Fatura[];
}

export default function DashboardFinanceiroTab() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [faturas, setFaturas] = useState<Fatura[]>([]);
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([]);
  const [notasCredito, setNotasCredito] = useState<NotaCredito[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [faturasRes, fornecedoresRes, notasRes] = await Promise.all([
        fetch(`${API_BASE}/faturas`),
        fetch(`${API_BASE}/fornecedores`),
        fetch(`${API_BASE}/notas-credito`),
      ]);

      const faturasData = await faturasRes.json();
      const fornecedoresData = await fornecedoresRes.json();
      const notasData = await notasRes.json();

      setFaturas(faturasData);
      setFornecedores(fornecedoresData);
      setNotasCredito(notasData);

      processarDados(faturasData, fornecedoresData, notasData);
    } catch (err) {
      console.error('Erro ao carregar dados:', err);
    } finally {
      setLoading(false);
    }
  };

  const processarDados = (
    faturas: Fatura[],
    fornecedores: Fornecedor[],
    notasCredito: NotaCredito[]
  ) => {
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    const fimSemana = new Date(hoje.getTime() + 7 * 24 * 60 * 60 * 1000);

    const faturasPendentes = faturas.filter((f) => !f.pago);
    const totalFaturasPagar = faturasPendentes.length;
    const valorTotalPagar = faturasPendentes.reduce(
      (acc, f) => acc + parseFloat(f.valor.toString()),
      0
    );

    const faturasPagasMes = faturas.filter(
      (f) => f.pago && f.data_pagamento && new Date(f.data_pagamento) >= inicioMes
    );
    const totalPagoMes = faturasPagasMes.reduce(
      (acc, f) => acc + parseFloat(f.valor.toString()),
      0
    );

    const totalNotasCredito = notasCredito.reduce(
      (acc, nc) => acc + parseFloat(nc.valor.toString()),
      0
    );

    const fornecedorMap = new Map<string, number>();
    faturas.forEach((f) => {
      const valor = fornecedorMap.get(f.fornecedor_nome) || 0;
      fornecedorMap.set(f.fornecedor_nome, valor + parseFloat(f.valor.toString()));
    });
    const topFornecedores = Array.from(fornecedorMap.entries())
      .map(([nome, valor]) => ({ nome, valor }))
      .sort((a, b) => b.valor - a.valor)
      .slice(0, 5);

    const faturasAVencerSemana = faturasPendentes.filter((f) => {
      if (!f.data_vencimento) return false;
      const vencimento = new Date(f.data_vencimento);
      return vencimento <= fimSemana && vencimento >= hoje;
    }).sort((a, b) => new Date(a.data_vencimento!).getTime() - new Date(b.data_vencimento!).getTime());

    let faturasPrestesVencer = 0;
    let faturasVencidas = 0;
    let valorPrestesVencer = 0;
    let valorVencido = 0;

    faturasPendentes.forEach((f) => {
      if (f.data_vencimento) {
        const vencimento = new Date(f.data_vencimento);
        vencimento.setHours(0, 0, 0, 0);
        const diffDias = Math.ceil((vencimento.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));
        
        if (diffDias < 0) {
          faturasVencidas++;
          valorVencido += parseFloat(f.valor.toString());
        } else if (diffDias <= 5) {
          faturasPrestesVencer++;
          valorPrestesVencer += parseFloat(f.valor.toString());
        }
      }
    });

    const faturasPorMes: { mes: string; total: number; pago: number; pendente: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const mes = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
      const mesStr = mes.toLocaleDateString('pt-PT', { month: 'short', year: '2-digit' });
      const faturasMes = faturas.filter((f) => {
        const dataEmissao = new Date(f.data_emissao);
        return dataEmissao.getMonth() === mes.getMonth() && dataEmissao.getFullYear() === mes.getFullYear();
      });
      const total = faturasMes.reduce((acc, f) => acc + parseFloat(f.valor.toString()), 0);
      const pago = faturasMes.filter((f) => f.pago).reduce((acc, f) => acc + parseFloat(f.valor.toString()), 0);
      faturasPorMes.push({ mes: mesStr, total, pago, pendente: total - pago });
    }

    const totalPago = faturas.filter((f) => f.pago).reduce((acc, f) => acc + parseFloat(f.valor.toString()), 0);
    const totalPendente = faturas.filter((f) => !f.pago).reduce((acc, f) => acc + parseFloat(f.valor.toString()), 0);

    const totalFaturas = faturas.length;
    const valorTotalFaturado = faturas.reduce((acc, f) => acc + parseFloat(f.valor.toString()), 0);
    const mediaValorFatura = totalFaturas > 0 ? valorTotalFaturado / totalFaturas : 0;
    const fornecedoresAtivos = fornecedores.length;
    const taxaPagamento = totalFaturas > 0 ? (faturas.filter(f => f.pago).length / totalFaturas) * 100 : 0;

    // Últimas faturas pagas (top 5 mais recentes)
    const ultimasFaturasPagas = faturas
      .filter(f => f.pago && f.data_pagamento)
      .sort((a, b) => new Date(b.data_pagamento!).getTime() - new Date(a.data_pagamento!).getTime())
      .slice(0, 5);

    setData({
      totalFaturasPagar,
      totalPagoMes,
      totalNotasCredito,
      valorTotalPagar,
      topFornecedores,
      faturasAVencerSemana,
      faturasPorMes,
      distribuicaoEstado: { pago: totalPago, pendente: totalPendente },
      faturasPrestesVencer,
      faturasVencidas,
      valorPrestesVencer,
      valorVencido,
      totalFaturas,
      mediaValorFatura,
      fornecedoresAtivos,
      taxaPagamento,
      valorTotalFaturado,
      ultimasFaturasPagas,
    });
  };

  const formatarValor = (valor: number) => {
    return new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(valor);
  };

  const formatarData = (data: string) => {
    return new Date(data).toLocaleDateString('pt-PT');
  };

  const calcularDiasAteVencimento = (dataVencimento: string) => {
    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);
    const vencimento = new Date(dataVencimento);
    vencimento.setHours(0, 0, 0, 0);
    return Math.ceil((vencimento.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));
  };

  const BarChart = ({ data, maxValue }: { data: { label: string; value: number; color: string }[]; maxValue: number }) => {
    return (
      <div style={styles.barChart}>
        {data.map((item, index) => (
          <div key={index} style={styles.barContainer}>
            <div style={styles.barLabel}>{item.label}</div>
            <div style={styles.barWrapper}>
              <div style={{ ...styles.bar, width: `${(item.value / maxValue) * 100}%`, backgroundColor: item.color }} />
            </div>
            <div style={styles.barValue}>{formatarValor(item.value)}</div>
          </div>
        ))}
      </div>
    );
  };

  const LineChart = ({ data }: { data: { label: string; pago: number; pendente: number }[] }) => {
    const maxValue = Math.max(...data.map((d) => Math.max(d.pago, d.pendente)));
    const pointsPago = data.map((d, i) => ({ x: (i / (data.length - 1)) * 100, y: 100 - (d.pago / maxValue) * 80 }));
    const pointsPendente = data.map((d, i) => ({ x: (i / (data.length - 1)) * 100, y: 100 - (d.pendente / maxValue) * 80 }));

    const pathPago = pointsPago.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
    const pathPendente = pointsPendente.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

    return (
      <div style={styles.lineChartContainer}>
        <svg viewBox="0 0 100 100" style={styles.lineChartSvg}>
          {[0, 25, 50, 75, 100].map((y) => (
            <line key={y} x1="0" y1={y} x2="100" y2={y} stroke="#e0e0e0" strokeWidth="0.5" />
          ))}
          <path d={pathPago} fill="none" stroke={COLORS.success} strokeWidth="2" />
          <path d={pathPendente} fill="none" stroke={COLORS.danger} strokeWidth="2" />
          {pointsPago.map((p, i) => <circle key={`pago-${i}`} cx={p.x} cy={p.y} r="2" fill={COLORS.success} />)}
          {pointsPendente.map((p, i) => <circle key={`pendente-${i}`} cx={p.x} cy={p.y} r="2" fill={COLORS.danger} />)}
        </svg>
        <div style={styles.lineChartLabels}>
          {data.map((d, i) => <span key={i} style={styles.lineChartLabel}>{d.label}</span>)}
        </div>
        <div style={styles.lineChartLegend}>
          <span style={{ ...styles.legendItem, color: COLORS.success }}>● Pago</span>
          <span style={{ ...styles.legendItem, color: COLORS.danger }}>● Pendente</span>
        </div>
      </div>
    );
  };

  const PieChart = ({ data }: { data: { label: string; value: number; color: string }[] }) => {
    const total = data.reduce((acc, d) => acc + d.value, 0);
    let currentAngle = 0;

    return (
      <div style={styles.pieChartContainer}>
        <svg viewBox="0 0 100 100" style={styles.pieChartSvg}>
          {data.map((d, i) => {
            const angle = (d.value / total) * 360;
            const startAngle = currentAngle;
            currentAngle += angle;
            const endAngle = currentAngle;
            const x1 = 50 + 40 * Math.cos((startAngle * Math.PI) / 180);
            const y1 = 50 + 40 * Math.sin((startAngle * Math.PI) / 180);
            const x2 = 50 + 40 * Math.cos((endAngle * Math.PI) / 180);
            const y2 = 50 + 40 * Math.sin((endAngle * Math.PI) / 180);
            const largeArc = angle > 180 ? 1 : 0;
            return (
              <path
                key={i}
                d={`M 50 50 L ${x1} ${y1} A 40 40 0 ${largeArc} 1 ${x2} ${y2} Z`}
                fill={d.color}
                stroke="white"
                strokeWidth="1"
              />
            );
          })}
        </svg>
        <div style={styles.pieChartLegend}>
          {data.map((d, i) => (
            <div key={i} style={styles.pieLegendItem}>
              <span style={{ ...styles.pieLegendColor, backgroundColor: d.color }} />
              <span>{d.label}: {formatarValor(d.value)}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const WaterfallChart = ({ data }: { data: { label: string; value: number; color: string }[] }) => {
    const maxValue = Math.max(...data.map((d) => Math.abs(d.value)));
    let cumulative = 0;

    return (
      <div style={styles.waterfallContainer}>
        {data.map((item, index) => {
          const height = (Math.abs(item.value) / maxValue) * 150;
          const isNegative = item.value < 0;
          const bottom = isNegative ? 150 - height + cumulative * (150 / maxValue) : cumulative * (150 / maxValue);
          cumulative += isNegative ? -Math.abs(item.value) : item.value;
          return (
            <div key={index} style={styles.waterfallItem}>
              <div
                style={{
                  ...styles.waterfallBar,
                  height: `${height}px`,
                  backgroundColor: item.color,
                  marginTop: isNegative ? 'auto' : `${150 - height - bottom}px`,
                }}
              />
              <div style={styles.waterfallLabel}>{item.label}</div>
              <div style={styles.waterfallValue}>{formatarValor(item.value)}</div>
            </div>
          );
        })}
      </div>
    );
  };

  if (loading) {
    return (
      <div style={styles.container}>
        <div style={styles.loading}>🔄 A carregar dashboard...</div>
      </div>
    );
  }

  if (!data) {
    return (
      <div style={styles.container}>
        <div style={styles.error}>❌ Erro ao carregar dados</div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <h2 style={styles.title}>📊 Dashboard Financeiro</h2>

      {/* KPIs */}
      <div style={styles.kpiGrid}>
        <div style={{ ...styles.kpiCard, borderLeftColor: COLORS.info }}>
          <div style={styles.kpiIcon}>📊</div>
          <div style={styles.kpiContent}>
            <div style={styles.kpiValue}>{data.totalFaturas}</div>
            <div style={styles.kpiLabel}>Total Faturas</div>
          </div>
        </div>

        <div style={{ ...styles.kpiCard, borderLeftColor: COLORS.primary }}>
          <div style={styles.kpiIcon}>💶</div>
          <div style={styles.kpiContent}>
            <div style={styles.kpiValue}>{formatarValor(data.valorTotalFaturado)}</div>
            <div style={styles.kpiLabel}>Total Faturado</div>
          </div>
        </div>

        <div style={{ ...styles.kpiCard, borderLeftColor: COLORS.danger }}>
          <div style={styles.kpiIcon}>💰</div>
          <div style={styles.kpiContent}>
            <div style={styles.kpiValue}>{data.totalFaturasPagar}</div>
            <div style={styles.kpiLabel}>Faturas por Pagar</div>
          </div>
        </div>

        <div style={{ ...styles.kpiCard, borderLeftColor: COLORS.success }}>
          <div style={styles.kpiIcon}>💵</div>
          <div style={styles.kpiContent}>
            <div style={styles.kpiValue}>{formatarValor(data.totalPagoMes)}</div>
            <div style={styles.kpiLabel}>Pago Este Mês</div>
          </div>
        </div>

        <div style={{ ...styles.kpiCard, borderLeftColor: COLORS.warning }}>
          <div style={styles.kpiIcon}>📝</div>
          <div style={styles.kpiContent}>
            <div style={styles.kpiValue}>{formatarValor(data.totalNotasCredito)}</div>
            <div style={styles.kpiLabel}>Notas de Crédito</div>
          </div>
        </div>

        <div style={{ ...styles.kpiCard, borderLeftColor: COLORS.secondary }}>
          <div style={styles.kpiIcon}>🏢</div>
          <div style={styles.kpiContent}>
            <div style={styles.kpiValue}>{data.fornecedoresAtivos}</div>
            <div style={styles.kpiLabel}>Fornecedores</div>
          </div>
        </div>

        <div style={{ ...styles.kpiCard, borderLeftColor: data.taxaPagamento >= 50 ? COLORS.success : COLORS.warning }}>
          <div style={styles.kpiIcon}>📈</div>
          <div style={styles.kpiContent}>
            <div style={styles.kpiValue}>{data.taxaPagamento.toFixed(1)}%</div>
            <div style={styles.kpiLabel}>Taxa de Pagamento</div>
          </div>
        </div>
      </div>

      {/* Alertas */}
      {data.faturasVencidas > 0 && (
        <div style={{...styles.alertBox, background: '#f8d7da', border: '2px solid #dc3545'}}>
          <div style={styles.alertIcon}>🚨</div>
          <div style={styles.alertContent}>
            <h4 style={{...styles.alertTitle, color: '#721c24'}}>
              ⚠️ ATENÇÃO: {data.faturasVencidas} Fatura(s) Vencida(s)
            </h4>
            <p style={{color: '#721c24', margin: '5px 0'}}>
              Valor total em atraso: <strong>{formatarValor(data.valorVencido)}</strong>
            </p>
          </div>
        </div>
      )}

      {/* Gráficos - 2 colunas */}
      <div style={styles.chartsGrid}>
        {/* Coluna 1 */}
        <div style={styles.chartCard}>
          <h3 style={styles.chartTitle}>📈 Evolução Mensal</h3>
          <LineChart
            data={data.faturasPorMes.map((m) => ({ label: m.mes, pago: m.pago, pendente: m.pendente }))}
          />
        </div>

        {/* Coluna 2 */}
        <div style={styles.chartCard}>
          <h3 style={styles.chartTitle}>🥧 Distribuição por Estado</h3>
          <PieChart
            data={[
              { label: 'Pago', value: data.distribuicaoEstado.pago, color: COLORS.success },
              { label: 'Pendente', value: data.distribuicaoEstado.pendente, color: COLORS.danger },
            ]}
          />
        </div>

        {/* Coluna 3 */}
        <div style={styles.chartCard}>
          <h3 style={styles.chartTitle}>🏆 Top 5 Fornecedores Mais Caros</h3>
          <BarChart
            data={data.topFornecedores.map((f) => ({ label: f.nome.substring(0, 15), value: f.valor, color: COLORS.primary }))}
            maxValue={data.topFornecedores[0]?.valor || 1}
          />
        </div>

        {/* Coluna 4 */}
        <div style={styles.chartCard}>
          <h3 style={styles.chartTitle}>🌊 Fluxo de Caixa</h3>
          <WaterfallChart
            data={[
              { label: 'Total Faturado', value: data.valorTotalFaturado, color: COLORS.info },
              { label: 'Pago', value: -data.distribuicaoEstado.pago, color: COLORS.success },
              { label: 'Notas Crédito', value: -data.totalNotasCredito, color: COLORS.warning },
              { label: 'Saldo', value: data.distribuicaoEstado.pendente - data.totalNotasCredito, color: COLORS.secondary },
            ]}
          />
        </div>
      </div>

      {/* NOVOS CARDS GRANDES */}
      <div style={styles.extraCardsGrid}>
        {/* Card 1: Faturas a Vencer */}
        <div style={styles.extraCard}>
          <h3 style={styles.extraCardTitle}>⏰ Faturas a Vencer (Próximos 7 Dias)</h3>
          {data.faturasAVencerSemana.length === 0 ? (
            <p style={styles.extraCardEmpty}>✅ Não há faturas a vencer nos próximos 7 dias!</p>
          ) : (
            <div style={styles.faturasList}>
              {data.faturasAVencerSemana.map((fatura) => {
                const dias = calcularDiasAteVencimento(fatura.data_vencimento!);
                return (
                  <div key={fatura.id} style={styles.faturaItem}>
                    <div style={styles.faturaInfo}>
                      <span style={styles.faturaNumero}>{fatura.numero_fatura}</span>
                      <span style={styles.faturaFornecedor}>{fatura.fornecedor_nome}</span>
                    </div>
                    <div style={styles.faturaDetails}>
                      <span style={styles.faturaValor}>{formatarValor(fatura.valor)}</span>
                      <span style={{...styles.faturaDias, color: dias <= 2 ? '#e74c3c' : '#f39c12'}}>
                        {dias === 0 ? 'Hoje' : dias === 1 ? 'Amanhã' : `${dias} dias`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Card 2: Últimas Faturas Pagas */}
        <div style={styles.extraCard}>
          <h3 style={styles.extraCardTitle}>✅ Últimas Faturas Pagas</h3>
          {data.ultimasFaturasPagas.length === 0 ? (
            <p style={styles.extraCardEmpty}>📭 Nenhuma fatura paga ainda.</p>
          ) : (
            <div style={styles.faturasList}>
              {data.ultimasFaturasPagas.map((fatura) => (
                <div key={fatura.id} style={styles.faturaItem}>
                  <div style={styles.faturaInfo}>
                    <span style={styles.faturaNumero}>{fatura.numero_fatura}</span>
                    <span style={styles.faturaFornecedor}>{fatura.fornecedor_nome}</span>
                  </div>
                  <div style={styles.faturaDetails}>
                    <span style={{...styles.faturaValor, color: '#27ae60'}}>{formatarValor(fatura.valor)}</span>
                    <span style={styles.faturaData}>
                      {fatura.data_pagamento ? formatarData(fatura.data_pagamento) : '-'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    animation: 'fadeIn 0.3s ease-out',
  },
  title: {
    color: 'white',
    marginBottom: '20px',
  },
  loading: {
    textAlign: 'center',
    padding: '40px',
    color: 'white',
  },
  error: {
    textAlign: 'center',
    padding: '40px',
    color: '#e74c3c',
  },
  kpiGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
    gap: '12px',
    marginBottom: '20px',
  },
  kpiCard: {
    background: 'white',
    borderRadius: '12px',
    padding: '16px',
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    boxShadow: '0 4px 15px rgba(0,0,0,0.1)',
    borderLeft: '4px solid',
  },
  kpiIcon: {
    fontSize: '28px',
  },
  kpiContent: {
    flex: 1,
  },
  kpiValue: {
    fontSize: '20px',
    fontWeight: 700,
    color: '#333',
  },
  kpiLabel: {
    fontSize: '11px',
    color: '#666',
    marginTop: '4px',
  },
  alertBox: {
    background: '#fff3cd',
    border: '2px solid #f39c12',
    borderRadius: '12px',
    padding: '20px',
    marginBottom: '20px',
    display: 'flex',
    gap: '15px',
  },
  alertIcon: {
    fontSize: '28px',
  },
  alertContent: {
    flex: 1,
  },
  alertTitle: {
    margin: '0 0 10px 0',
    color: '#856404',
  },
  chartsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: '20px',
    marginBottom: '20px',
  },
  chartCard: {
    background: 'white',
    borderRadius: '12px',
    padding: '20px',
    boxShadow: '0 4px 15px rgba(0,0,0,0.1)',
  },
  chartTitle: {
    margin: '0 0 15px 0',
    color: '#333',
    fontSize: '16px',
    fontWeight: 600,
  },
  barChart: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  barContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
  },
  barLabel: {
    width: '100px',
    fontSize: '12px',
    color: '#666',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },
  barWrapper: {
    flex: 1,
    height: '20px',
    backgroundColor: '#f0f0f0',
    borderRadius: '4px',
    overflow: 'hidden',
  },
  bar: {
    height: '100%',
    borderRadius: '4px',
    transition: 'width 0.3s ease',
  },
  barValue: {
    width: '80px',
    fontSize: '12px',
    fontWeight: 600,
    color: '#333',
    textAlign: 'right',
  },
  lineChartContainer: {
    padding: '10px',
  },
  lineChartSvg: {
    width: '100%',
    height: '150px',
    overflow: 'visible',
  },
  lineChartLabels: {
    display: 'flex',
    justifyContent: 'space-between',
    marginTop: '10px',
    padding: '0 5px',
  },
  lineChartLabel: {
    fontSize: '10px',
    color: '#666',
  },
  lineChartLegend: {
    display: 'flex',
    justifyContent: 'center',
    gap: '20px',
    marginTop: '15px',
  },
  legendItem: {
    fontSize: '12px',
    fontWeight: 600,
  },
  pieChartContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '20px',
  },
  pieChartSvg: {
    width: '150px',
    height: '150px',
  },
  pieChartLegend: {
    flex: 1,
  },
  pieLegendItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '8px',
    fontSize: '13px',
  },
  pieLegendColor: {
    width: '12px',
    height: '12px',
    borderRadius: '2px',
  },
  waterfallContainer: {
    display: 'flex',
    justifyContent: 'space-around',
    alignItems: 'flex-end',
    height: '200px',
    padding: '10px',
  },
  waterfallItem: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    width: '80px',
  },
  waterfallBar: {
    width: '40px',
    borderRadius: '4px 4px 0 0',
    transition: 'all 0.3s ease',
  },
  waterfallLabel: {
    fontSize: '10px',
    color: '#666',
    textAlign: 'center',
    marginTop: '8px',
    height: '30px',
  },
  waterfallValue: {
    fontSize: '11px',
    fontWeight: 600,
    color: '#333',
    marginTop: '4px',
  },
  // NOVOS CARDS
  extraCardsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: '20px',
  },
  extraCard: {
    background: 'white',
    borderRadius: '12px',
    padding: '20px',
    boxShadow: '0 4px 15px rgba(0,0,0,0.1)',
    minHeight: '280px',
  },
  extraCardTitle: {
    margin: '0 0 15px 0',
    color: '#333',
    fontSize: '16px',
    fontWeight: 600,
    paddingBottom: '10px',
    borderBottom: '2px solid #e0e0e0',
  },
  extraCardEmpty: {
    textAlign: 'center',
    color: '#666',
    padding: '40px 20px',
    fontSize: '14px',
  },
  faturasList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  faturaItem: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '12px',
    background: '#f8f9fa',
    borderRadius: '8px',
    borderLeft: '3px solid #667eea',
  },
  faturaInfo: {
    display: 'flex',
    flexDirection: 'column',
    gap: '4px',
  },
  faturaNumero: {
    fontSize: '13px',
    fontWeight: 600,
    color: '#333',
  },
  faturaFornecedor: {
    fontSize: '12px',
    color: '#666',
  },
  faturaDetails: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: '4px',
  },
  faturaValor: {
    fontSize: '14px',
    fontWeight: 700,
    color: '#333',
  },
  faturaDias: {
    fontSize: '11px',
    fontWeight: 600,
  },
  faturaData: {
    fontSize: '11px',
    color: '#27ae60',
    fontWeight: 500,
  },
};
