// src/controllers/activitiesController.js
const { supabase } = require('../config/supabase');

exports.getAll = async (req, res) => {
  try {
    const { type, is_done, deal_id, contact_id } = req.query;
    let query = supabase
      .from('activities')
      .select('*, contacts(name), deals(name)')
      .eq('owner_id', req.user.id)
      .order('activity_date', { ascending: false });

    if (type)       query = query.eq('type', type);
    if (deal_id)    query = query.eq('deal_id', deal_id);
    if (contact_id) query = query.eq('contact_id', contact_id);
    if (is_done !== undefined) query = query.eq('is_done', is_done === 'true');

    const { data, error } = await query;
    if (error) throw error;
    res.json({ activities: data });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch activities.' });
  }
};

exports.create = async (req, res) => {
  try {
    const { type, title, note, activity_date, deal_id, contact_id } = req.body;
    const { data, error } = await supabase
      .from('activities')
      .insert([{ type, title, note, activity_date, deal_id, contact_id, owner_id: req.user.id }])
      .select()
      .single();
    if (error) throw error;
    res.status(201).json({ activity: data, message: 'Activity logged.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to log activity.' });
  }
};

exports.toggle = async (req, res) => {
  try {
    const { data: current } = await supabase.from('activities').select('is_done').eq('id', req.params.id).single();
    const newDone = !current?.is_done;
    const { data, error } = await supabase
      .from('activities')
      .update({ is_done: newDone, done_at: newDone ? new Date().toISOString() : null })
      .eq('id', req.params.id)
      .eq('owner_id', req.user.id)
      .select().single();
    if (error) throw error;
    res.json({ activity: data });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update activity.' });
  }
};

exports.remove = async (req, res) => {
  try {
    await supabase.from('activities').delete().eq('id', req.params.id).eq('owner_id', req.user.id);
    res.json({ message: 'Activity deleted.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete activity.' });
  }
};


// ════════════════════════════════════════════════════════════════
// EMAILS CONTROLLER
// ════════════════════════════════════════════════════════════════
exports.getEmails = async (req, res) => {
  try {
    const { direction, contact_id } = req.query;
    let query = supabase
      .from('emails')
      .select('*, contacts(name, email)')
      .eq('sent_by', req.user.id)
      .order('sent_at', { ascending: false });

    if (direction)  query = query.eq('direction', direction);
    if (contact_id) query = query.eq('contact_id', contact_id);

    const { data, error } = await query;
    if (error) throw error;
    res.json({ emails: data });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch emails.' });
  }
};

exports.sendEmail = async (req, res) => {
  try {
    const { subject, body, contact_id, deal_id } = req.body;

    // In production: integrate with SendGrid / Nodemailer here
    // For now we just log it to the database
    const { data, error } = await supabase
      .from('emails')
      .insert([{ subject, body, contact_id, deal_id, direction: 'outbound', is_read: true, sent_by: req.user.id }])
      .select()
      .single();

    if (error) throw error;
    res.status(201).json({ email: data, message: 'Email sent and logged.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to send email.' });
  }
};

exports.markRead = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('emails')
      .update({ is_read: true, read_at: new Date().toISOString() })
      .eq('id', req.params.id)
      .select().single();
    if (error) throw error;
    res.json({ email: data });
  } catch (err) {
    res.status(500).json({ error: 'Failed to mark email as read.' });
  }
};


// ════════════════════════════════════════════════════════════════
// REMINDERS CONTROLLER
// ════════════════════════════════════════════════════════════════
exports.getReminders = async (req, res) => {
  try {
    const { is_done, priority } = req.query;
    let query = supabase
      .from('reminders')
      .select('*, contacts(name), deals(name)')
      .eq('owner_id', req.user.id)
      .order('due_date', { ascending: true });

    if (priority !== undefined) query = query.eq('priority', priority);
    if (is_done !== undefined)  query = query.eq('is_done', is_done === 'true');

    const { data, error } = await query;
    if (error) throw error;
    res.json({ reminders: data });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch reminders.' });
  }
};

exports.createReminder = async (req, res) => {
  try {
    const { title, due_date, due_time, priority, deal_id, contact_id } = req.body;
    const { data, error } = await supabase
      .from('reminders')
      .insert([{ title, due_date, due_time, priority, deal_id, contact_id, owner_id: req.user.id }])
      .select().single();
    if (error) throw error;
    res.status(201).json({ reminder: data, message: 'Reminder set.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create reminder.' });
  }
};

exports.toggleReminder = async (req, res) => {
  try {
    const { data: current } = await supabase.from('reminders').select('is_done').eq('id', req.params.id).single();
    const newDone = !current?.is_done;
    const { data, error } = await supabase
      .from('reminders')
      .update({ is_done: newDone, done_at: newDone ? new Date().toISOString() : null })
      .eq('id', req.params.id)
      .eq('owner_id', req.user.id)
      .select().single();
    if (error) throw error;
    res.json({ reminder: data });
  } catch (err) {
    res.status(500).json({ error: 'Failed to toggle reminder.' });
  }
};

exports.deleteReminder = async (req, res) => {
  try {
    await supabase.from('reminders').delete().eq('id', req.params.id).eq('owner_id', req.user.id);
    res.json({ message: 'Reminder deleted.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete reminder.' });
  }
};
