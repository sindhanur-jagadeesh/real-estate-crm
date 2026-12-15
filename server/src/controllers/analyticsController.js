import mongoose from 'mongoose';
import Transaction from '../models/transaction.js';
import Lead from '../models/lead.js';

/**
 * Analytics controller — MongoDB aggregation pipelines for weekly KPIs.
 *
 * 1. weeklyRevenueTrend — completed transactions grouped by ISO week.
 * 2. leadConversion     — overall + per-source conversion (accepted / total).
 * 3. listingPopularity  — leads grouped by property of interest (top listings).
 */

/** Group completed transactions into ISO-week buckets. */
export async function weeklyRevenueTrend() {
  return Transaction.aggregate([
    { $match: { status: 'Completed' } },
    {
      $group: {
        _id: {
          year: { $isoWeekYear: '$date' },
          week: { $isoWeek: '$date' }
        },
        revenue: { $sum: '$amount' },
        count: { $sum: 1 }
      }
    },
    { $sort: { '_id.year': -1, '_id.week': -1 } },
    { $limit: 12 },
    {
      $project: {
        _id: 0,
        year: '$_id.year',
        week: '$_id.week',
        label: {
          $concat: [
            { $toString: '$_id.year' },
            '-W',
            { $toString: '$_id.week' }
          ]
        },
        revenue: 1,
        count: 1
      }
    }
  ]);
}

/** Lead conversion: accepted vs total (overall + by source). */
export async function leadConversion() {
  const [total, accepted, bySource] = await Promise.all([
    Lead.countDocuments({}),
    Lead.countDocuments({ status: 'Accepted' }),
    Lead.aggregate([
      {
        $group: {
          _id: '$source',
          total: { $sum: 1 },
          accepted: {
            $sum: { $cond: [{ $eq: ['$status', 'Accepted'] }, 1, 0] }
          }
        }
      },
      { $sort: { total: -1 } },
      {
        $project: {
          _id: 0,
          source: '$_id',
          total: 1,
          accepted: 1,
          conversionRate: {
            $cond: [
              { $gt: ['$total', 0] },
              {
                $round: [
                  { $multiply: [{ $divide: ['$accepted', '$total'] }, 100] },
                  1
                ]
              },
              0
            ]
          }
        }
      }
    ])
  ]);

  return {
    total,
    accepted,
    conversionRate: total > 0 ? Math.round((accepted / total) * 1000) / 10 : 0,
    bySource
  };
}

/** Listing popularity: leads per property (top 5, joined with titles). */
export async function listingPopularity() {
  return Lead.aggregate([
    { $match: { propertyOfInterest: { $ne: null } } },
    {
      $group: {
        _id: '$propertyOfInterest',
        leads: { $sum: 1 },
        accepted: {
          $sum: { $cond: [{ $eq: ['$status', 'Accepted'] }, 1, 0] }
        }
      }
    },
    { $sort: { leads: -1 } },
    { $limit: 5 },
    {
      $lookup: {
        from: 'properties',
        localField: '_id',
        foreignField: '_id',
        as: 'property'
      }
    },
    { $unwind: { path: '$property', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 0,
        propertyId: '$_id',
        title: { $ifNull: ['$property.title', '(deleted property)'] },
        leads: 1,
        accepted: 1
      }
    }
  ]);
}

/** Aggregate everything into the KPI payload. */
export async function getKpis(req, res, next) {
  try {
    const [revenueTrend, conversion, popularity] = await Promise.all([
      weeklyRevenueTrend(),
      leadConversion(),
      listingPopularity()
    ]);

    res.json({
      success: true,
      data: {
        revenueTrend,
        conversion,
        listingPopularity: popularity
      }
    });
  } catch (err) {
    next(err);
  }
}
