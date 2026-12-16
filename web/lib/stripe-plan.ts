import Stripe from 'stripe'
import { NO_PLAN, planState, type PlanState } from './stripe-tier'

export async function readPlan(customer: string | null): Promise<PlanState> {
  if (!customer) return NO_PLAN
  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { timeout: 3000, maxNetworkRetries: 0 })
    return planState((await stripe.subscriptions.list({ customer, limit: 10, expand: ['data.schedule'] })).data)
  } catch {
    return NO_PLAN
  }
}
