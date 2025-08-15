import { db } from '../db';
import { medicalEquipmentTable } from '../db/schema';
import { type DashboardStats } from '../schema';
import { sql, count, sum, eq } from 'drizzle-orm';

export const getDashboardStats = async (): Promise<DashboardStats> => {
  try {
    // Get total equipment count and total stock in a single query
    const totalsResult = await db.select({
      total_equipment: count(),
      total_stock: sum(medicalEquipmentTable.stock_quantity)
    })
    .from(medicalEquipmentTable)
    .execute();

    // Get condition breakdown
    const conditionResults = await db.select({
      condition: medicalEquipmentTable.condition,
      count: count()
    })
    .from(medicalEquipmentTable)
    .groupBy(medicalEquipmentTable.condition)
    .execute();

    // Extract totals (handle potential null from sum)
    const totals = totalsResult[0];
    const totalEquipment = totals.total_equipment || 0;
    const totalStock = totals.total_stock ? parseInt(totals.total_stock.toString()) : 0;

    // Initialize condition summary
    const conditionSummary = {
      good: 0,
      minor_damage: 0,
      major_damage: 0
    };

    // Populate condition summary from results
    conditionResults.forEach(result => {
      const condition = result.condition as keyof typeof conditionSummary;
      conditionSummary[condition] = result.count;
    });

    return {
      total_equipment: totalEquipment,
      total_stock: totalStock,
      condition_summary: conditionSummary
    };
  } catch (error) {
    console.error('Dashboard stats retrieval failed:', error);
    throw error;
  }
};