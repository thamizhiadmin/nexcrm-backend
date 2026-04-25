// src/controllers/contactsController.js
const { supabase } = require('../config/supabase');

// ── GET ALL CONTACTS ──────────────────────────────────────────
exports.getAll = async (req, res) => {
  try {
    const { search, status, segment, page = 1, limit = 50 } = req.query;
    const from = (page - 1) * limit;
    const to   = from + limit - 1;

    let query = supabase
      .from('contacts')
      .select('*', { count: 'exact' })
      .eq('owner_id', req.user.id)
      .order('created_at', { ascending: false })
      .range(from, to);

    if (search)  query = query.ilike('name', `%${search}%`);
    if (status)  query = query.eq('status', status);
    if (segment) query = query.eq('segment', segment);

    const { data, error, count } = await query;
    if (error) throw error;

    res.json({ contacts: data, total: count, page: Number(page), limit: Number(limit) });
  } catch (err) {
    console.error('getAll contacts error:', err);
    res.status(500).json({ error: 'Failed to fetch contacts.' });
  }
};

// ── GET SINGLE CONTACT ────────────────────────────────────────
exports.getOne = async (req, res) => {
  try {
    const { data: contact, error } = await supabase
      .from('contacts')
      .select('*')
      .eq('id', req.params.id)
      .eq('owner_id', req.user.id)
      .single();

    if (error || !contact) return res.status(404).json({ error: 'Contact not found.' });

    // Also fetch linked deals and recent emails
    const { data: deals }  = await supabase.from('deals').select('id, name, value, stage').eq('contact_id', contact.id);
    const { data: emails } = await supabase.from('emails').select('id, subject, direction, sent_at').eq('contact_id', contact.id).order('sent_at', { ascending: false }).limit(5);

    res.json({ contact, deals: deals || [], emails: emails || [] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch contact.' });
  }
};

// ── CREATE CONTACT ────────────────────────────────────────────
exports.create = async (req, res) => {
  try {
    const { name, email, phone, company, job_title, status, segment, source, notes } = req.body;

    const { data, error } = await supabase
      .from('contacts')
      .insert([{ name, email, phone, company, job_title, status, segment, source, notes, owner_id: req.user.id }])
      .select()
      .single();

    if (error) throw error;
    res.status(201).json({ contact: data, message: 'Contact created.' });
  } catch (err) {
    console.error('create contact error:', err);
    res.status(500).json({ error: 'Failed to create contact.' });
  }
};

// ── UPDATE CONTACT ────────────────────────────────────────────
exports.update = async (req, res) => {
  try {
    const allowed = ['name','email','phone','company','job_title','status','segment','source','notes'];
    const updates = {};
    allowed.forEach(k => { if (req.body[k] !== undefined) updates[k] = req.body[k]; });

    const { data, error } = await supabase
      .from('contacts')
      .update(updates)
      .eq('id', req.params.id)
      .eq('owner_id', req.user.id)
      .select()
      .single();

    if (error || !data) return res.status(404).json({ error: 'Contact not found.' });
    res.json({ contact: data, message: 'Contact updated.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update contact.' });
  }
};

// ── DELETE CONTACT ────────────────────────────────────────────
exports.remove = async (req, res) => {
  try {
    const { error } = await supabase
      .from('contacts')
      .delete()
      .eq('id', req.params.id)
      .eq('owner_id', req.user.id);

    if (error) throw error;
    res.json({ message: 'Contact deleted.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete contact.' });
  }
};
