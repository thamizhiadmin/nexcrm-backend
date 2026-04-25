// src/controllers/dealsController.js
const { supabase } = require('../config/supabase');

exports.getAll = async (req, res) => {
  try {
    const { stage, search, page = 1, limit = 50 } = req.query;
    const from = (page - 1) * limit;
    const to   = from + limit - 1;

    let query = supabase
      .from('deals')
      .select('*, contacts(name, company, email)', { count: 'exact' })
      .eq('owner_id', req.user.id)
      .order('created_at', { ascending: false })
      .range(from, to);

    if (stage)  query = query.eq('stage', stage);
    if (search) query = query.ilike('name', `%${search}%`);

    const { data, error, count } = await query;
    if (error) throw error;
    res.json({ deals: data, total: count });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch deals.' });
  }
};

exports.getOne = async (req, res) => {
  try {
    const { data: deal, error } = await supabase
      .from('deals')
      .select('*, contacts(name, company, email, phone)')
      .eq('id', req.params.id)
      .eq('owner_id', req.user.id)
      .single();

    if (error || !deal) return res.status(404).json({ error: 'Deal not found.' });

    const { data: activities } = await supabase
      .from('activities')
      .select('*')
      .eq('deal_id', deal.id)
      .order('activity_date', { ascending: false });

    const { data: history } = await supabase
      .from('deal_stage_history')
      .select('*')
      .eq('deal_id', deal.id)
      .order('changed_at', { ascending: false });

    res.json({ deal, activities: activities || [], history: history || [] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch deal.' });
  }
};

exports.create = async (req, res) => {
  try {
    const { name, value, stage, probability, close_date, description, contact_id } = req.body;

    const { data, error } = await supabase
      .from('deals')
      .insert([{ name, value, stage: stage || 'Lead', probability: probability || 20, close_date, description, contact_id, owner_id: req.user.id }])
      .select()
      .single();

    if (error) throw error;

    // Log initial stage in history
    await supabase.from('deal_stage_history').insert([{
      deal_id: data.id, from_stage: null, to_stage: data.stage, changed_by: req.user.id
    }]);

    res.status(201).json({ deal: data, message: 'Deal created.' });
  } catch (err) {
    console.error('create deal error:', err);
    res.status(500).json({ error: 'Failed to create deal.' });
  }
};

exports.update = async (req, res) => {
  try {
    // Fetch current deal to track stage change
    const { data: current } = await supabase
      .from('deals')
      .select('stage')
      .eq('id', req.params.id)
      .single();

    const allowed = ['name','value','stage','probability','close_date','description','contact_id'];
    const updates = {};
    allowed.forEach(k => { if (req.body[k] !== undefined) updates[k] = req.body[k]; });

    const { data, error } = await supabase
      .from('deals')
      .update(updates)
      .eq('id', req.params.id)
      .eq('owner_id', req.user.id)
      .select()
      .single();

    if (error || !data) return res.status(404).json({ error: 'Deal not found.' });

    // Log stage change if stage was updated
    if (updates.stage && current && updates.stage !== current.stage) {
      await supabase.from('deal_stage_history').insert([{
        deal_id: data.id, from_stage: current.stage, to_stage: updates.stage, changed_by: req.user.id
      }]);
    }

    res.json({ deal: data, message: 'Deal updated.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update deal.' });
  }
};

exports.remove = async (req, res) => {
  try {
    const { error } = await supabase
      .from('deals')
      .delete()
      .eq('id', req.params.id)
      .eq('owner_id', req.user.id);

    if (error) throw error;
    res.json({ message: 'Deal deleted.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete deal.' });
  }
};

// ── PIPELINE SUMMARY ──────────────────────────────────────────
exports.pipelineSummary = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('deals')
      .select('stage, value, probability')
      .eq('owner_id', req.user.id);

    if (error) throw error;

    const stages = ['Lead','Qualified','Proposal','Negotiation','Won','Lost'];
    const summary = stages.map(stage => {
      const stageDeals = data.filter(d => d.stage === stage);
      return {
        stage,
        count:          stageDeals.length,
        total_value:    stageDeals.reduce((s, d) => s + Number(d.value), 0),
        weighted_value: stageDeals.reduce((s, d) => s + Number(d.value) * (d.probability / 100), 0),
      };
    });

    const won  = data.filter(d => d.stage === 'Won');
    const lost = data.filter(d => d.stage === 'Lost');

    res.json({
      summary,
      stats: {
        total_pipeline:  data.filter(d => !['Won','Lost'].includes(d.stage)).reduce((s,d)=>s+Number(d.value),0),
        won_revenue:     won.reduce((s,d)=>s+Number(d.value),0),
        win_rate:        (won.length + lost.length) > 0 ? Math.round(won.length / (won.length + lost.length) * 100) : 0,
        active_deals:    data.filter(d => !['Won','Lost'].includes(d.stage)).length,
      }
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch pipeline summary.' });
  }
};
