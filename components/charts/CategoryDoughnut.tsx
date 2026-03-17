'use client'
import { Doughnut } from 'react-chartjs-2'
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js'
import { Category } from '@/lib/types'
import { CAT_COLOR } from '@/lib/utils'

ChartJS.register(ArcElement, Tooltip, Legend)

interface Props {
  data: { category: Category; revenue: number }[]
}

export default function CategoryDoughnut({ data }: Props) {
  if (!data.length) {
    return (
      <Doughnut
        data={{ labels: ['No sales'], datasets: [{ data: [1], backgroundColor: ['#2a3045'], borderWidth: 0 }] }}
        options={{ responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { enabled: false } }, cutout: '65%' }}
      />
    )
  }

  return (
    <Doughnut
      data={{
        labels: data.map(d => d.category.charAt(0).toUpperCase() + d.category.slice(1)),
        datasets: [{
          data: data.map(d => d.revenue),
          backgroundColor: data.map(d => CAT_COLOR[d.category] || '#8892a4'),
          borderWidth: 2,
          borderColor: '#161a23',
          hoverBorderColor: '#161a23',
        }]
      }}
      options={{
        responsive: true,
        maintainAspectRatio: false,
        cutout: '65%',
        plugins: {
          legend: { position: 'bottom', labels: { color: '#8892a4', font: { size: 11 }, padding: 12, usePointStyle: true } },
          tooltip: { callbacks: { label: ctx => ` ${ctx.label}: R${(ctx.raw as number).toFixed(2)}` } }
        }
      }}
    />
  )
}
